import { Router } from "express";
import db from "../lib/db";

const router = Router();

router.get("/dashboard/summary", (req, res) => {
  const taskRow = db.prepare(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as completed
    FROM tasks
    WHERE date(created_at) = date('now')
  `).get() as { total: number; completed: number | null };

  const balanceRow = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as totalIncome,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as totalExpense
    FROM expenses
    WHERE date(created_at) = date('now')
  `).get() as { totalIncome: number; totalExpense: number };

  res.json({
    todayTaskTotal: taskRow.total,
    todayTaskCompleted: taskRow.completed ?? 0,
    focusSessions: 0,
    balance: balanceRow.totalIncome - balanceRow.totalExpense,
  });
});

export default router;
