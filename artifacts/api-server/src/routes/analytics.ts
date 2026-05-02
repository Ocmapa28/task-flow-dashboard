import { Router } from "express";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.get("/analytics/tasks-by-day", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  res.json(db.prepare("SELECT date(created_at) as day, COUNT(*) as total, SUM(CASE WHEN completed=1 THEN 1 ELSE 0 END) as done FROM tasks WHERE user_id=? AND created_at>=date('now','-6 days') GROUP BY day ORDER BY day ASC").all(uid));
});

router.get("/analytics/expenses-30days", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  res.json(db.prepare("SELECT date(created_at) as day, SUM(CASE WHEN type='income' THEN amount ELSE 0 END) as income, SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) as expense FROM expenses WHERE user_id=? AND created_at>=date('now','-29 days') GROUP BY day ORDER BY day ASC").all(uid));
});

router.get("/analytics/tasks-by-tag", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  res.json(db.prepare("SELECT tag, COUNT(*) as total, SUM(CASE WHEN completed=1 THEN 1 ELSE 0 END) as done FROM tasks WHERE user_id=? GROUP BY tag").all(uid));
});

router.get("/analytics/mood-trend", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const moodScore: Record<string, number> = { "😊": 5, "😄": 5, "🙂": 4, "😐": 3, "😔": 2, "😢": 1, "😡": 1 };
  const rows = db.prepare("SELECT date, mood FROM journal WHERE user_id=? AND date >= date('now','-6 days') ORDER BY date ASC").all(uid) as any[];
  res.json(rows.map(r => ({ date: r.date, mood: r.mood, score: moodScore[r.mood] ?? 3 })));
});

export default router;
