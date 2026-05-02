import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.post("/ai/chat", requireAuth, async (req, res) => {
  const uid = req.session.userId!;
  const { message, context } = req.body as any;
  if (!message) { res.status(400).json({ error: "message required" }); return; }

  const apiKey = process.env["ANTHROPIC_API_KEY"];
  if (!apiKey) { res.status(500).json({ error: "ANTHROPIC_API_KEY not configured" }); return; }

  const client = new Anthropic({ apiKey });
  const tasks = db.prepare("SELECT text, tag, completed, due_date, priority FROM tasks WHERE user_id=? ORDER BY created_at DESC LIMIT 20").all(uid) as any[];
  const balance = db.prepare(`SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) as i, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) as e FROM expenses WHERE user_id=? AND date(created_at)=date('now')`).get(uid) as any;
  const habits = db.prepare("SELECT name FROM habits WHERE user_id=?").all(uid) as any[];
  const goals = db.prepare("SELECT title, target, current, unit FROM goals WHERE user_id=? AND current < target LIMIT 5").all(uid) as any[];
  const pending = tasks.filter(t => !t.completed);
  const done = tasks.filter(t => t.completed);

  const systemPrompt = `You are FocusFlow AI Coach. The user is a student-entrepreneur.

Their today's data:
- Tasks done: ${done.length}, pending: ${pending.length}
- Pending tasks: ${pending.slice(0,5).map(t => `${t.text} [${t.tag}, ${t.priority}]`).join(", ") || "none"}
- Today's balance: ₹${(balance.i - balance.e).toFixed(2)} (income: ₹${balance.i.toFixed(0)}, spent: ₹${balance.e.toFixed(0)})
- Focus sessions today: ${context?.sessions ?? 0}
- Active habits: ${habits.map(h => h.name).join(", ") || "none"}
- Active goals: ${goals.map(g => `${g.title} (${g.current}/${g.target} ${g.unit})`).join(", ") || "none"}

Give short (under 150 words), motivating, actionable advice. Use bullet points when listing. Be like a smart, friendly coach.`;

  try {
    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      system: systemPrompt,
      messages: [{ role: "user", content: message }],
    });
    res.json({ reply: response.content[0].type === "text" ? response.content[0].text : "" });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "AI error" });
  }
});

export default router;
