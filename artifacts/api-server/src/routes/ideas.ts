import { Router } from "express";
import db from "../lib/db";

const router = Router();

router.get("/ideas", (req, res) => {
  const ideas = db.prepare("SELECT id, text, created_at as createdAt FROM ideas ORDER BY created_at DESC").all();
  res.json(ideas);
});

router.post("/ideas", (req, res) => {
  const { text } = req.body as { text: string };
  if (!text) {
    res.status(400).json({ error: "text is required" });
    return;
  }
  const info = db.prepare("INSERT INTO ideas (text) VALUES (?)").run(text);
  const idea = db.prepare("SELECT id, text, created_at as createdAt FROM ideas WHERE id = ?").get(info.lastInsertRowid);
  res.status(201).json(idea);
});

router.delete("/ideas/:id", (req, res) => {
  const id = Number(req.params["id"]);
  db.prepare("DELETE FROM ideas WHERE id = ?").run(id);
  res.json({ success: true });
});

export default router;
