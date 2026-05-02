import { Router } from "express";
import db from "../lib/db.js";

const router = Router();

router.get("/goals", (_req, res) => {
  const goals = db.prepare("SELECT * FROM goals ORDER BY created_at DESC").all();
  res.json(goals);
});

router.post("/goals", (req, res) => {
  const { title, target, unit, deadline } = req.body;
  if (!title || target == null) { res.status(400).json({ error: "title and target required" }); return; }
  const result = db.prepare(
    "INSERT INTO goals (title, target, unit, deadline) VALUES (?, ?, ?, ?)"
  ).run(title, Number(target), unit || "", deadline || null);
  const goal = db.prepare("SELECT * FROM goals WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(goal);
});

router.patch("/goals/:id", (req, res) => {
  const { current } = req.body;
  db.prepare("UPDATE goals SET current = ? WHERE id = ?").run(Number(current), Number(req.params.id));
  const goal = db.prepare("SELECT * FROM goals WHERE id = ?").get(Number(req.params.id));
  res.json(goal);
});

router.delete("/goals/:id", (req, res) => {
  db.prepare("DELETE FROM goals WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
});

export default router;
