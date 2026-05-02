import { Router } from "express";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.get("/tasks", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const tasks = db.prepare(`
    SELECT id, text, tag, completed, week_day, due_date, priority, created_at as createdAt
    FROM tasks WHERE user_id = ?
    ORDER BY
      CASE priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 WHEN 'Low' THEN 3 ELSE 2 END,
      created_at DESC
  `).all(uid) as any[];
  res.json(tasks.map(t => ({ ...t, completed: t.completed === 1 })));
});

router.post("/tasks", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const { text, tag, due_date, priority } = req.body as { text: string; tag: string; due_date?: string; priority?: string };
  if (!text || !tag) { res.status(400).json({ error: "text and tag are required" }); return; }
  const p = priority || "Medium";
  const info = db.prepare("INSERT INTO tasks (user_id, text, tag, due_date, priority) VALUES (?, ?, ?, ?, ?)").run(uid, text, tag, due_date || null, p);
  const task = db.prepare("SELECT id, text, tag, completed, week_day, due_date, priority, created_at as createdAt FROM tasks WHERE id = ?").get(info.lastInsertRowid) as any;
  res.status(201).json({ ...task, completed: task.completed === 1 });
});

router.patch("/tasks/:id", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const id = Number(req.params["id"]);
  const { completed, text, tag, due_date, priority } = req.body as any;
  const existing = db.prepare("SELECT * FROM tasks WHERE id = ? AND user_id = ?").get(id, uid) as any;
  if (!existing) { res.status(404).json({ error: "Task not found" }); return; }
  db.prepare("UPDATE tasks SET completed=?, text=?, tag=?, due_date=?, priority=? WHERE id=?").run(
    completed !== undefined ? (completed ? 1 : 0) : existing.completed,
    text ?? existing.text,
    tag ?? existing.tag,
    due_date !== undefined ? due_date : existing.due_date,
    priority ?? existing.priority,
    id,
  );
  const updated = db.prepare("SELECT id, text, tag, completed, week_day, due_date, priority, created_at as createdAt FROM tasks WHERE id = ?").get(id) as any;
  res.json({ ...updated, completed: updated.completed === 1 });
});

router.delete("/tasks/:id", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  db.prepare("DELETE FROM tasks WHERE id = ? AND user_id = ?").run(Number(req.params["id"]), uid);
  res.json({ success: true });
});

router.get("/tasks/today-count", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const row = db.prepare(`SELECT COUNT(*) as total, SUM(CASE WHEN completed=1 THEN 1 ELSE 0 END) as completed FROM tasks WHERE user_id=? AND date(created_at)=date('now')`).get(uid) as any;
  res.json({ total: row.total, completed: row.completed ?? 0 });
});

export default router;
