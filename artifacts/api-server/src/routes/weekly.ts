import { Router } from "express";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

router.get("/weekly", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const rows = db.prepare("SELECT * FROM tasks WHERE user_id=? AND week_day IS NOT NULL ORDER BY created_at DESC").all(uid) as any[];
  const plan: Record<string, any[]> = {};
  DAYS.forEach(d => { plan[d] = []; });
  rows.forEach(t => { if (plan[t.week_day]) plan[t.week_day].push({ ...t, completed: t.completed === 1 }); });
  res.json(plan);
});

router.patch("/tasks/:id/week-day", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const { weekDay } = req.body as { weekDay: string };
  db.prepare("UPDATE tasks SET week_day=? WHERE id=? AND user_id=?").run(DAYS.includes(weekDay) ? weekDay : null, Number(req.params["id"]), uid);
  res.json({ ok: true });
});

export default router;
