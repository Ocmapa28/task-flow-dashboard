import { Router } from "express";
import db from "../lib/db.js";

const router = Router();

router.get("/habits", (_req, res) => {
  const habits = db.prepare("SELECT * FROM habits ORDER BY created_at ASC").all() as any[];
  const today = new Date().toISOString().split("T")[0];
  const result = habits.map((h: any) => {
    const todayDone = db.prepare("SELECT 1 FROM habit_logs WHERE habit_id = ? AND date = ?").get(h.id, today);
    // streak: count consecutive days ending today
    const logs = db.prepare(
      "SELECT date FROM habit_logs WHERE habit_id = ? ORDER BY date DESC"
    ).all(h.id) as { date: string }[];
    let streak = 0;
    const d = new Date();
    for (let i = 0; i < 365; i++) {
      const ds = d.toISOString().split("T")[0];
      if (logs.find(l => l.date === ds)) { streak++; d.setDate(d.getDate() - 1); }
      else break;
    }
    return { ...h, todayDone: !!todayDone, streak };
  });
  res.json(result);
});

router.post("/habits", (req, res) => {
  const { name } = req.body;
  if (!name) { res.status(400).json({ error: "name required" }); return; }
  const r = db.prepare("INSERT INTO habits (name) VALUES (?)").run(name);
  const habit = db.prepare("SELECT * FROM habits WHERE id = ?").get(r.lastInsertRowid);
  res.status(201).json({ ...(habit as any), todayDone: false, streak: 0 });
});

router.delete("/habits/:id", (req, res) => {
  db.prepare("DELETE FROM habits WHERE id = ?").run(Number(req.params.id));
  res.json({ ok: true });
});

router.get("/habits/:id/logs", (req, res) => {
  const days: string[] = [];
  const d = new Date();
  for (let i = 29; i >= 0; i--) {
    const dd = new Date(d);
    dd.setDate(d.getDate() - i);
    days.push(dd.toISOString().split("T")[0]);
  }
  const logs = db.prepare(
    "SELECT date FROM habit_logs WHERE habit_id = ? AND date >= ?",
  ).all(Number(req.params.id), days[0]) as { date: string }[];
  const logSet = new Set(logs.map(l => l.date));
  res.json(days.map(date => ({ date, done: logSet.has(date) })));
});

router.post("/habits/:id/log", (req, res) => {
  const today = new Date().toISOString().split("T")[0];
  try {
    db.prepare("INSERT INTO habit_logs (habit_id, date) VALUES (?, ?)").run(Number(req.params.id), today);
  } catch { /* duplicate */ }
  res.json({ ok: true });
});

router.delete("/habits/:id/log", (req, res) => {
  const today = new Date().toISOString().split("T")[0];
  db.prepare("DELETE FROM habit_logs WHERE habit_id = ? AND date = ?").run(Number(req.params.id), today);
  res.json({ ok: true });
});

export default router;
