import { Router } from "express";
import db from "../lib/db.js";

const router = Router();

// Focus sessions last 7 days (stored as JSON in localStorage on client — proxy via tasks done per day)
router.get("/analytics/tasks-by-day", (_req, res) => {
  const rows = db.prepare(`
    SELECT date(created_at) as day, COUNT(*) as total,
      SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as done
    FROM tasks
    WHERE created_at >= date('now', '-6 days')
    GROUP BY day ORDER BY day ASC
  `).all();
  res.json(rows);
});

router.get("/analytics/expenses-30days", (_req, res) => {
  const rows = db.prepare(`
    SELECT date(created_at) as day,
      SUM(CASE WHEN type='income' THEN amount ELSE 0 END) as income,
      SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) as expense
    FROM expenses
    WHERE created_at >= date('now', '-29 days')
    GROUP BY day ORDER BY day ASC
  `).all();
  res.json(rows);
});

router.get("/analytics/tasks-by-tag", (_req, res) => {
  const rows = db.prepare(`
    SELECT tag,
      COUNT(*) as total,
      SUM(CASE WHEN completed=1 THEN 1 ELSE 0 END) as done
    FROM tasks GROUP BY tag
  `).all();
  res.json(rows);
});

export default router;
