import { Router } from "express";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.get("/profile/stats", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const tasksTotal = (db.prepare("SELECT COUNT(*) as n FROM tasks WHERE user_id=? AND completed=1").get(uid) as any).n;
  const incomeRow = db.prepare("SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) as i, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) as e FROM expenses WHERE user_id=?").get(uid) as any;
  const habitsCount = (db.prepare("SELECT COUNT(*) as n FROM habits WHERE user_id=?").get(uid) as any).n;
  const goalsCount = (db.prepare("SELECT COUNT(*) as n FROM goals WHERE user_id=?").get(uid) as any).n;
  const goalsCompleted = (db.prepare("SELECT COUNT(*) as n FROM goals WHERE user_id=? AND current>=target AND target>0").get(uid) as any).n;
  const badgesCount = (db.prepare("SELECT COUNT(*) as n FROM badges WHERE user_id=?").get(uid) as any).n;
  const journalDays = (db.prepare("SELECT COUNT(*) as n FROM journal WHERE user_id=?").get(uid) as any).n;
  res.json({ tasksCompleted: tasksTotal, netSavings: incomeRow.i - incomeRow.e, habitsCount, goalsCount, goalsCompleted, badgesCount, journalDays });
});

router.get("/profile/share-stats", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const user = db.prepare("SELECT name FROM users WHERE id=?").get(uid) as any;
  const now = new Date();
  const weekStart = new Date(now); weekStart.setDate(now.getDate() - 6);
  const fmt = (d: Date) => d.toLocaleDateString([], { month: "short", day: "numeric" });

  const tasksDone = (db.prepare("SELECT COUNT(*) as n FROM tasks WHERE user_id=? AND completed=1 AND created_at>=date('now','-6 days')").get(uid) as any).n;
  const totalTasks = (db.prepare("SELECT COUNT(*) as n FROM tasks WHERE user_id=? AND created_at>=date('now','-6 days')").get(uid) as any).n;
  const savings = db.prepare("SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) as i, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) as e FROM expenses WHERE user_id=? AND created_at>=date('now','-6 days')").get(uid) as any;
  const habitLogs = (db.prepare("SELECT COUNT(*) as n FROM habit_logs WHERE habit_id IN (SELECT id FROM habits WHERE user_id=?) AND date>=date('now','-6 days')").get(uid) as any).n;
  const habits = (db.prepare("SELECT COUNT(*) as n FROM habits WHERE user_id=?").get(uid) as any).n;
  const journalDays = (db.prepare("SELECT COUNT(*) as n FROM journal WHERE user_id=? AND date>=date('now','-6 days')").get(uid) as any).n;

  res.json({
    name: user?.name || "User",
    weekRange: `${fmt(weekStart)} – ${fmt(now)}`,
    tasksDone,
    totalTasks,
    focusSessions: tasksDone,
    netSavings: savings.i - savings.e,
    habitLogs,
    habits,
    journalDays,
  });
});

router.patch("/profile/name", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const { name } = req.body as { name: string };
  if (!name?.trim()) { res.status(400).json({ error: "Name required" }); return; }
  db.prepare("UPDATE users SET name = ? WHERE id = ?").run(name.trim(), uid);
  res.json({ user: db.prepare("SELECT id, name, email, created_at FROM users WHERE id = ?").get(uid) });
});

export default router;
