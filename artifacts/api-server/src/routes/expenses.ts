import { Router } from "express";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.get("/expenses", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  res.json(db.prepare("SELECT id, label, amount, type, created_at as createdAt FROM expenses WHERE user_id=? ORDER BY created_at DESC").all(uid));
});

router.post("/expenses", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const { label, amount, type } = req.body as any;
  if (!label || amount === undefined || !type) { res.status(400).json({ error: "label, amount and type are required" }); return; }
  const info = db.prepare("INSERT INTO expenses (user_id, label, amount, type) VALUES (?, ?, ?, ?)").run(uid, label, amount, type);
  res.status(201).json(db.prepare("SELECT id, label, amount, type, created_at as createdAt FROM expenses WHERE id=?").get(info.lastInsertRowid));
});

router.delete("/expenses/:id", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  db.prepare("DELETE FROM expenses WHERE id=? AND user_id=?").run(Number(req.params["id"]), uid);
  res.json({ success: true });
});

router.get("/expenses/balance", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const row = db.prepare(`SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) as totalIncome, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) as totalExpense FROM expenses WHERE user_id=?`).get(uid) as any;
  res.json({ totalIncome: row.totalIncome, totalExpense: row.totalExpense, balance: row.totalIncome - row.totalExpense });
});

router.get("/expenses/last-7-days", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  res.json(db.prepare(`SELECT date(created_at) as date, COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) as income, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) as expense FROM expenses WHERE user_id=? AND created_at>=datetime('now','-7 days') GROUP BY date(created_at) ORDER BY date ASC`).all(uid));
});

export default router;
