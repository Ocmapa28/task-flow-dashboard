import { Router } from "express";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.get("/ideas", requireAuth, (req, res) => {
  res.json(db.prepare("SELECT id, text, created_at as createdAt FROM ideas WHERE user_id=? ORDER BY created_at DESC").all(req.session.userId!));
});

router.post("/ideas", requireAuth, (req, res) => {
  const { text } = req.body as { text: string };
  if (!text) { res.status(400).json({ error: "text is required" }); return; }
  const info = db.prepare("INSERT INTO ideas (user_id, text) VALUES (?, ?)").run(req.session.userId!, text);
  res.status(201).json(db.prepare("SELECT id, text, created_at as createdAt FROM ideas WHERE id=?").get(info.lastInsertRowid));
});

router.delete("/ideas/:id", requireAuth, (req, res) => {
  db.prepare("DELETE FROM ideas WHERE id=? AND user_id=?").run(Number(req.params["id"]), req.session.userId!);
  res.json({ success: true });
});

export default router;
