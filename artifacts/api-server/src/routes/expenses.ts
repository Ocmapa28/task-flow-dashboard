import { Router } from "express";
import db from "../lib/db";

const router = Router();

router.get("/expenses", (req, res) => {
  const expenses = db.prepare("SELECT id, label, amount, type, created_at as createdAt FROM expenses ORDER BY created_at DESC").all();
  res.json(expenses);
});

router.post("/expenses", (req, res) => {
  const { label, amount, type } = req.body as { label: string; amount: number; type: string };
  if (!label || amount === undefined || !type) {
    res.status(400).json({ error: "label, amount and type are required" });
    return;
  }
  const info = db.prepare("INSERT INTO expenses (label, amount, type) VALUES (?, ?, ?)").run(label, amount, type);
  const expense = db.prepare("SELECT id, label, amount, type, created_at as createdAt FROM expenses WHERE id = ?").get(info.lastInsertRowid);
  res.status(201).json(expense);
});

router.delete("/expenses/:id", (req, res) => {
  const id = Number(req.params["id"]);
  db.prepare("DELETE FROM expenses WHERE id = ?").run(id);
  res.json({ success: true });
});

router.get("/expenses/balance", (req, res) => {
  const row = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as totalIncome,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as totalExpense
    FROM expenses
  `).get() as { totalIncome: number; totalExpense: number };
  res.json({
    totalIncome: row.totalIncome,
    totalExpense: row.totalExpense,
    balance: row.totalIncome - row.totalExpense,
  });
});

router.get("/expenses/last-7-days", (req, res) => {
  const rows = db.prepare(`
    SELECT
      date(created_at) as date,
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as income,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as expense
    FROM expenses
    WHERE created_at >= datetime('now', '-7 days')
    GROUP BY date(created_at)
    ORDER BY date ASC
  `).all();
  res.json(rows);
});

export default router;
