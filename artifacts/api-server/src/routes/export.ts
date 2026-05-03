import { Router } from "express";
import PDFDocument from "pdfkit";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.get("/export/weekly-report", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const user = db.prepare("SELECT name, email, plan FROM users WHERE id=?").get(uid) as any;

  if (user?.plan !== "pro") {
    res.status(403).json({ error: "PDF export is a Pro feature. Upgrade at /pricing to unlock it.", proRequired: true });
    return;
  }

  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - 6);
  const weekStartStr = weekStart.toISOString().split("T")[0];
  const todayStr = new Date().toISOString().split("T")[0];

  const tasks = db.prepare(`SELECT text, tag, completed, priority, due_date FROM tasks WHERE user_id=? AND created_at>=date('now','-6 days') ORDER BY CASE priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END`).all(uid) as any[];
  const expenses = db.prepare(`SELECT label, amount, type, created_at FROM expenses WHERE user_id=? AND created_at>=date('now','-6 days') ORDER BY created_at DESC`).all(uid) as any[];
  const goals = db.prepare("SELECT title, target, current, unit FROM goals WHERE user_id=?").all(uid) as any[];
  const habits = db.prepare("SELECT h.name, COUNT(hl.id) as days_done FROM habits h LEFT JOIN habit_logs hl ON h.id=hl.habit_id AND hl.date>=date('now','-6 days') WHERE h.user_id=? GROUP BY h.id").all(uid) as any[];

  const totalIncome = expenses.filter((e: any) => e.type === "income").reduce((s: number, e: any) => s + e.amount, 0);
  const totalExpense = expenses.filter((e: any) => e.type === "expense").reduce((s: number, e: any) => s + e.amount, 0);
  const doneTasks = tasks.filter((t: any) => t.completed).length;

  const doc = new PDFDocument({ margin: 50, size: "A4" });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="focusflow-weekly-${todayStr}.pdf"`);
  doc.pipe(res);

  doc.rect(0, 0, 595, 80).fill("#6366f1");
  doc.fillColor("#ffffff").fontSize(24).font("Helvetica-Bold").text("FocusFlow", 50, 25);
  doc.fontSize(10).font("Helvetica").text("PRO · Weekly Productivity Report", 50, 52);
  doc.fillColor("#e0e7ff").fontSize(10).text(`${user?.name || "User"} · ${weekStartStr} → ${todayStr}`, 350, 35, { align: "right", width: 200 });

  doc.fillColor("#1e293b").moveDown(2);
  let y = 100;

  const cards = [
    { label: "Tasks Done", value: `${doneTasks}/${tasks.length}`, color: "#6366f1" },
    { label: "Net Balance", value: `₹${(totalIncome - totalExpense).toFixed(0)}`, color: "#10b981" },
    { label: "Goals Active", value: String(goals.length), color: "#f59e0b" },
    { label: "Habits", value: String(habits.length), color: "#ec4899" },
  ];
  const cardW = 110, cardH = 55, gap = 14, startX = 50;
  cards.forEach((card, i) => {
    const x = startX + i * (cardW + gap);
    doc.roundedRect(x, y, cardW, cardH, 6).fillAndStroke("#f8fafc", "#e2e8f0");
    doc.fillColor(card.color).fontSize(18).font("Helvetica-Bold").text(card.value, x + 8, y + 10, { width: cardW - 16 });
    doc.fillColor("#64748b").fontSize(9).font("Helvetica").text(card.label, x + 8, y + 36, { width: cardW - 16 });
  });
  y += cardH + 24;

  doc.fillColor("#1e293b").fontSize(14).font("Helvetica-Bold").text("Tasks This Week", 50, y);
  y += 20;
  if (tasks.length === 0) {
    doc.fillColor("#94a3b8").fontSize(10).font("Helvetica").text("No tasks this week.", 50, y); y += 16;
  } else {
    const priColors: Record<string, string> = { High: "#ef4444", Medium: "#f59e0b", Low: "#22c55e" };
    tasks.slice(0, 15).forEach(t => {
      const mark = t.completed ? "✓" : "○";
      doc.fillColor(t.completed ? "#94a3b8" : "#1e293b").fontSize(10).font(t.completed ? "Helvetica" : "Helvetica-Bold").text(`${mark}  ${t.text}`, 50, y, { width: 350 });
      doc.fillColor(priColors[t.priority] || "#f59e0b").fontSize(8).text(t.priority, 420, y + 1);
      doc.fillColor("#94a3b8").text(t.tag, 470, y + 1);
      y += 16;
      if (y > 750) { doc.addPage(); y = 50; }
    });
    if (tasks.length > 15) { doc.fillColor("#94a3b8").fontSize(9).text(`...and ${tasks.length - 15} more tasks`, 50, y); y += 14; }
  }

  y += 10;
  doc.fillColor("#1e293b").fontSize(14).font("Helvetica-Bold").text("Income & Expenses", 50, y);
  y += 20;
  doc.fillColor("#10b981").fontSize(11).font("Helvetica-Bold").text(`Total Income: ₹${totalIncome.toFixed(2)}`, 50, y);
  doc.fillColor("#ef4444").text(`Total Expenses: ₹${totalExpense.toFixed(2)}`, 230, y);
  doc.fillColor(totalIncome >= totalExpense ? "#10b981" : "#ef4444").text(`Net: ₹${(totalIncome - totalExpense).toFixed(2)}`, 420, y);
  y += 18;
  expenses.slice(0, 10).forEach((e: any) => {
    if (y > 750) { doc.addPage(); y = 50; }
    doc.fillColor(e.type === "income" ? "#10b981" : "#ef4444").fontSize(9).font("Helvetica").text(`${e.type === "income" ? "+" : "-"}₹${e.amount.toFixed(2)}  ${e.label}`, 50, y, { width: 400 });
    y += 13;
  });

  y += 10;
  if (y > 700) { doc.addPage(); y = 50; }
  doc.fillColor("#1e293b").fontSize(14).font("Helvetica-Bold").text("Goals Progress", 50, y);
  y += 20;
  if (goals.length === 0) {
    doc.fillColor("#94a3b8").fontSize(10).font("Helvetica").text("No goals set.", 50, y); y += 14;
  } else {
    goals.forEach((g: any) => {
      if (y > 750) { doc.addPage(); y = 50; }
      const pct = g.target > 0 ? Math.min(100, Math.round((g.current / g.target) * 100)) : 0;
      doc.fillColor("#1e293b").fontSize(10).font("Helvetica-Bold").text(g.title, 50, y, { width: 300 });
      doc.fillColor("#6366f1").text(`${pct}%`, 360, y);
      doc.fillColor("#94a3b8").fontSize(9).font("Helvetica").text(`${g.current}/${g.target} ${g.unit}`, 400, y);
      y += 15;
      doc.rect(50, y, 300, 6).fill("#f1f5f9");
      doc.rect(50, y, Math.round(300 * pct / 100), 6).fill("#6366f1");
      y += 16;
    });
  }

  doc.fillColor("#cbd5e1").fontSize(8).font("Helvetica").text(`Generated by FocusFlow PRO · ${new Date().toLocaleString()}`, 50, 800, { align: "center", width: 495 });
  doc.end();
});

export default router;
