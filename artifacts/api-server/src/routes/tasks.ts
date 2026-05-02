import { Router } from "express";
import db from "../lib/db";

const router = Router();

router.get("/tasks", (req, res) => {
  const tasks = db.prepare("SELECT id, text, tag, completed, created_at as createdAt FROM tasks ORDER BY created_at DESC").all();
  const result = (tasks as Array<{ id: number; text: string; tag: string; completed: number; createdAt: string }>).map((t) => ({
    ...t,
    completed: t.completed === 1,
  }));
  res.json(result);
});

router.post("/tasks", (req, res) => {
  const { text, tag } = req.body as { text: string; tag: string };
  if (!text || !tag) {
    res.status(400).json({ error: "text and tag are required" });
    return;
  }
  const stmt = db.prepare("INSERT INTO tasks (text, tag) VALUES (?, ?)");
  const info = stmt.run(text, tag);
  const task = db.prepare("SELECT id, text, tag, completed, created_at as createdAt FROM tasks WHERE id = ?").get(info.lastInsertRowid) as { id: number; text: string; tag: string; completed: number; createdAt: string };
  res.status(201).json({ ...task, completed: task.completed === 1 });
});

router.patch("/tasks/:id", (req, res) => {
  const id = Number(req.params["id"]);
  const { completed, text, tag } = req.body as { completed?: boolean; text?: string; tag?: string };
  const existing = db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as { id: number; text: string; tag: string; completed: number } | undefined;
  if (!existing) {
    res.status(404).json({ error: "Task not found" });
    return;
  }
  const newCompleted = completed !== undefined ? (completed ? 1 : 0) : existing.completed;
  const newText = text ?? existing.text;
  const newTag = tag ?? existing.tag;
  db.prepare("UPDATE tasks SET completed = ?, text = ?, tag = ? WHERE id = ?").run(newCompleted, newText, newTag, id);
  const updated = db.prepare("SELECT id, text, tag, completed, created_at as createdAt FROM tasks WHERE id = ?").get(id) as { id: number; text: string; tag: string; completed: number; createdAt: string };
  res.json({ ...updated, completed: updated.completed === 1 });
});

router.delete("/tasks/:id", (req, res) => {
  const id = Number(req.params["id"]);
  db.prepare("DELETE FROM tasks WHERE id = ?").run(id);
  res.json({ success: true });
});

router.get("/tasks/today-count", (req, res) => {
  const row = db.prepare(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as completed
    FROM tasks
    WHERE date(created_at) = date('now')
  `).get() as { total: number; completed: number | null };
  res.json({ total: row.total, completed: row.completed ?? 0 });
});

export default router;
