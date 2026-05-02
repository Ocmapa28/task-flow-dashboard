import { Router } from "express";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.get("/profile/stats", requireAuth, (req, res) => {
  const uid = req.session.userId!;

  const tasksTotal = (db.prepare("SELECT COUNT(*) as n FROM tasks WHERE user_id=? AND completed=1").get(uid) as any).n;
  const focusHoursRaw = (db.prepare("SELECT COUNT(*) as n FROM tasks WHERE user_id=? AND completed=1").get(uid) as any).n;
  const incomeRow = (db.prepare("SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) as i, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) as e FROM expenses WHERE user_id=?").get(uid) as any);
  const habitsCount = (db.prepare("SELECT COUNT(*) as n FROM habits WHERE user_id=?").get(uid) as any).n;
  const goalsCount = (db.prepare("SELECT COUNT(*) as n FROM goals WHERE user_id=?").get(uid) as any).n;
  const goalsCompleted = (db.prepare("SELECT COUNT(*) as n FROM goals WHERE user_id=? AND current>=target").get(uid) as any).n;

  res.json({
    tasksCompleted: tasksTotal,
    netSavings: incomeRow.i - incomeRow.e,
    habitsCount,
    goalsCount,
    goalsCompleted,
  });
});

router.patch("/profile/name", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const { name } = req.body as { name: string };
  if (!name || !name.trim()) { res.status(400).json({ error: "Name required" }); return; }
  db.prepare("UPDATE users SET name = ? WHERE id = ?").run(name.trim(), uid);
  const user = db.prepare("SELECT id, name, email, created_at FROM users WHERE id = ?").get(uid) as any;
  res.json({ user });
});

export default router;
