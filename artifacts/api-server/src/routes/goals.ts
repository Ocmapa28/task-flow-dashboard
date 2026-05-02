import { Router } from "express";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.get("/goals", requireAuth, (req, res) => {
  res.json(db.prepare("SELECT * FROM goals WHERE user_id=? ORDER BY created_at DESC").all(req.session.userId!));
});

router.post("/goals", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const { title, target, unit, deadline } = req.body as any;
  if (!title || target == null) { res.status(400).json({ error: "title and target required" }); return; }
  const r = db.prepare("INSERT INTO goals (user_id, title, target, unit, deadline) VALUES (?, ?, ?, ?, ?)").run(uid, title, Number(target), unit || "", deadline || null);
  res.status(201).json(db.prepare("SELECT * FROM goals WHERE id=?").get(r.lastInsertRowid));
});

router.patch("/goals/:id", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const { current } = req.body as any;
  db.prepare("UPDATE goals SET current=? WHERE id=? AND user_id=?").run(Number(current), Number(req.params["id"]), uid);
  res.json(db.prepare("SELECT * FROM goals WHERE id=?").get(Number(req.params["id"])));
});

router.delete("/goals/:id", requireAuth, (req, res) => {
  db.prepare("DELETE FROM goals WHERE id=? AND user_id=?").run(Number(req.params["id"]), req.session.userId!);
  res.json({ ok: true });
});

export default router;
