import { Router } from "express";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.get("/dashboard/summary", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const taskRow = db.prepare(`SELECT COUNT(*) as total, SUM(CASE WHEN completed=1 THEN 1 ELSE 0 END) as completed FROM tasks WHERE user_id=? AND date(created_at)=date('now')`).get(uid) as any;
  const balanceRow = db.prepare(`SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) as totalIncome, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) as totalExpense FROM expenses WHERE user_id=? AND date(created_at)=date('now')`).get(uid) as any;
  const overdueCount = (db.prepare(`SELECT COUNT(*) as n FROM tasks WHERE user_id=? AND completed=0 AND due_date IS NOT NULL AND due_date < date('now')`).get(uid) as any).n;
  const allExpBalance = db.prepare(`SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) as i, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) as e FROM expenses WHERE user_id=?`).get(uid) as any;

  res.json({
    todayTaskTotal: taskRow.total,
    todayTaskCompleted: taskRow.completed ?? 0,
    balance: balanceRow.totalIncome - balanceRow.totalExpense,
    overdueCount,
    allTimeBalance: allExpBalance.i - allExpBalance.e,
  });
});

router.get("/dashboard/notifications", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const notes: { type: string; message: string }[] = [];

  const overdue = db.prepare(`SELECT COUNT(*) as n FROM tasks WHERE user_id=? AND completed=0 AND due_date IS NOT NULL AND due_date < date('now')`).get(uid) as any;
  if (overdue.n > 0) notes.push({ type: "error", message: `⚠️ You have ${overdue.n} overdue task${overdue.n > 1 ? 's' : ''}` });

  const balance = db.prepare(`SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) as i, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) as e FROM expenses WHERE user_id=? AND date(created_at)=date('now')`).get(uid) as any;
  if (balance.e > balance.i * 0.8 && balance.e > 0) notes.push({ type: "warning", message: `💰 You've spent ₹${balance.e.toFixed(0)} today — watch your budget!` });

  const habits = db.prepare("SELECT id FROM habits WHERE user_id=?").all(uid) as any[];
  for (const h of habits) {
    const streak = (db.prepare("SELECT COUNT(*) as n FROM habit_logs WHERE habit_id=? AND date >= date('now','-6 days')").get(h.id) as any).n;
    if (streak >= 7) { notes.push({ type: "success", message: `🔥 7-day streak! Keep up your habits!` }); break; }
  }

  const hour = new Date().getHours();
  const sessKey = `ff_sessions_${new Date().toDateString()}`;
  if (hour >= 14) notes.push({ type: "info", message: `⏰ Afternoon check-in: Remember to log your focus sessions!` });

  res.json(notes.slice(0, 3));
});

export default router;
