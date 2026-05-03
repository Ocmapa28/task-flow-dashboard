import { Router } from "express";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.post("/focus/log", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const today = new Date().toISOString().split("T")[0];
  db.prepare("INSERT INTO focus_sessions (user_id, date, count) VALUES (?, ?, 1) ON CONFLICT(user_id, date) DO UPDATE SET count=count+1").run(uid, today);
  const row = db.prepare("SELECT count FROM focus_sessions WHERE user_id=? AND date=?").get(uid, today) as any;
  res.json({ count: row?.count ?? 1 });
});

router.get("/focus/today", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const today = new Date().toISOString().split("T")[0];
  const row = db.prepare("SELECT count FROM focus_sessions WHERE user_id=? AND date=?").get(uid, today) as any;
  res.json({ count: row?.count ?? 0 });
});

router.get("/focus/week", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const rows = db.prepare("SELECT date, count FROM focus_sessions WHERE user_id=? AND date>=date('now','-6 days') ORDER BY date ASC").all(uid) as any[];
  const total = rows.reduce((s, r) => s + r.count, 0);
  res.json({ sessions: rows, total });
});

export default router;
