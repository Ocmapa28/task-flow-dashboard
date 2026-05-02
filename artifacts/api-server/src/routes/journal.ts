import { Router } from "express";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.get("/journal", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  res.json(db.prepare("SELECT date, entry, mood FROM journal WHERE user_id=? ORDER BY date DESC LIMIT 7").all(uid));
});

router.get("/journal/today", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const today = new Date().toISOString().split("T")[0];
  const row = db.prepare("SELECT date, entry, mood FROM journal WHERE user_id=? AND date=?").get(uid, today);
  res.json(row || { date: today, entry: "", mood: "😊" });
});

router.post("/journal", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const { date, entry, mood } = req.body as { date: string; entry: string; mood: string };
  if (!date) { res.status(400).json({ error: "date required" }); return; }
  db.prepare("INSERT INTO journal (user_id, date, entry, mood) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, date) DO UPDATE SET entry=excluded.entry, mood=excluded.mood")
    .run(uid, date, entry ?? "", mood ?? "😊");
  res.json({ ok: true });
});

export default router;
