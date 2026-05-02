import { Router } from "express";
import db from "../lib/db.js";

const router = Router();

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

router.get("/weekly", (_req, res) => {
  const rows = db.prepare(
    "SELECT * FROM tasks WHERE week_day IS NOT NULL ORDER BY created_at DESC"
  ).all() as any[];

  const plan: Record<string, any[]> = {};
  DAYS.forEach(d => { plan[d] = []; });
  rows.forEach((t: any) => {
    if (plan[t.week_day]) plan[t.week_day].push(t);
  });
  res.json(plan);
});

router.patch("/tasks/:id/week-day", (req, res) => {
  const { weekDay } = req.body;
  const validDay = DAYS.includes(weekDay) ? weekDay : null;
  db.prepare("UPDATE tasks SET week_day = ? WHERE id = ?").run(validDay, Number(req.params.id));
  res.json({ ok: true });
});

export default router;
