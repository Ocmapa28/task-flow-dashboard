import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

const FREE_DAILY_LIMIT = 5;

function getRemainingMessages(userId: number): { remaining: number; isPro: boolean } {
  const user = db.prepare("SELECT plan FROM users WHERE id=?").get(userId) as any;
  if (user?.plan === "pro") return { remaining: Infinity, isPro: true };
  const today = new Date().toISOString().split("T")[0];
  const usage = db.prepare("SELECT message_count FROM ai_daily_usage WHERE user_id=? AND date=?").get(userId, today) as any;
  const used = usage?.message_count ?? 0;
  return { remaining: Math.max(0, FREE_DAILY_LIMIT - used), isPro: false };
}

function incrementUsage(userId: number) {
  const today = new Date().toISOString().split("T")[0];
  db.prepare("INSERT INTO ai_daily_usage (user_id, date, message_count) VALUES (?, ?, 1) ON CONFLICT(user_id, date) DO UPDATE SET message_count=message_count+1").run(userId, today);
}

function buildSystemPrompt(uid: number, sessions: number): string {
  const tasks = db.prepare("SELECT text, tag, completed, due_date, priority FROM tasks WHERE user_id=? ORDER BY created_at DESC LIMIT 20").all(uid) as any[];
  const balance = db.prepare("SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) as i, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) as e FROM expenses WHERE user_id=? AND date(created_at)=date('now')").get(uid) as any;
  const habits = db.prepare("SELECT name FROM habits WHERE user_id=?").all(uid) as any[];
  const goals = db.prepare("SELECT title, target, current, unit FROM goals WHERE user_id=? AND current < target LIMIT 5").all(uid) as any[];
  const pending = tasks.filter(t => !t.completed);
  const done = tasks.filter(t => t.completed);

  return `You are FocusFlow AI Coach — a smart, warm, motivating coach for a student-entrepreneur.

Live user data:
- Tasks completed today: ${done.length}, pending: ${pending.length}
- Pending tasks: ${pending.slice(0,5).map((t: any) => `${t.text} [${t.tag}, ${t.priority}]`).join(", ") || "none"}
- Today's balance: ₹${(balance.i - balance.e).toFixed(2)} (income: ₹${balance.i.toFixed(0)}, spent: ₹${balance.e.toFixed(0)})
- Focus sessions today: ${sessions}
- Active habits: ${habits.map((h: any) => h.name).join(", ") || "none"}
- Active goals: ${goals.map((g: any) => `${g.title} (${g.current}/${g.target} ${g.unit})`).join(", ") || "none"}

COMMAND PARSING: If the user asks you to create a task or goal, respond with a JSON block at the END of your message:
\`\`\`action
{"type":"create_task","text":"task name","tag":"Study","priority":"Medium"}
\`\`\`
or
\`\`\`action
{"type":"create_goal","title":"goal name","target":10,"unit":"pages"}
\`\`\`

Keep replies under 150 words. Use bullet points for lists. Be warm, specific, and actionable.`;
}

router.post("/ai/chat", requireAuth, async (req, res) => {
  const uid = req.session.userId!;
  const { message, messages = [], sessions = 0 } = req.body as any;
  if (!message) { res.status(400).json({ error: "message required" }); return; }

  const { remaining, isPro } = getRemainingMessages(uid);
  if (!isPro && remaining <= 0) {
    res.status(429).json({ error: "Daily limit reached", limitReached: true, remaining: 0 });
    return;
  }

  const apiKey = process.env["ANTHROPIC_API_KEY"];
  if (!apiKey) { res.status(500).json({ error: "ANTHROPIC_API_KEY not configured" }); return; }

  const client = new Anthropic({ apiKey });
  const history = (messages as any[]).slice(-10).map((m: any) => ({ role: m.role as "user" | "assistant", content: m.content }));
  history.push({ role: "user", content: message });

  try {
    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 512,
      system: buildSystemPrompt(uid, sessions),
      messages: history,
    });
    const reply = response.content[0].type === "text" ? response.content[0].text : "";

    let action = null;
    const actionMatch = reply.match(/```action\s*([\s\S]*?)```/);
    if (actionMatch) { try { action = JSON.parse(actionMatch[1].trim()); } catch {} }
    const cleanReply = reply.replace(/```action[\s\S]*?```/g, "").trim();

    if (action?.type === "create_task") {
      db.prepare("INSERT INTO tasks (user_id, text, tag, priority) VALUES (?, ?, ?, ?)").run(uid, action.text || "New Task", action.tag || "Personal", action.priority || "Medium");
    } else if (action?.type === "create_goal") {
      db.prepare("INSERT INTO goals (user_id, title, target, unit) VALUES (?, ?, ?, ?)").run(uid, action.title || "New Goal", action.target || 10, action.unit || "");
    }

    incrementUsage(uid);
    const newRemaining = isPro ? null : remaining - 1;
    res.json({ reply: cleanReply, action, remaining: newRemaining, isPro });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "AI error" });
  }
});

router.get("/ai/morning-briefing", requireAuth, async (req, res) => {
  const uid = req.session.userId!;
  const user = db.prepare("SELECT name FROM users WHERE id=?").get(uid) as any;

  const apiKey = process.env["ANTHROPIC_API_KEY"];
  if (!apiKey) { res.json({ briefing: `Good morning, ${user?.name || "there"}! 👋 Ready to crush today? Check your tasks and start with the highest-priority item.` }); return; }

  const yd = new Date(Date.now() - 86400000).toISOString().split("T")[0];
  const yesterdayTasks = db.prepare("SELECT COUNT(*) as total, SUM(CASE WHEN completed=1 THEN 1 ELSE 0 END) as done FROM tasks WHERE user_id=? AND date(created_at)=?").get(uid, yd) as any;
  const todayPending = db.prepare("SELECT text FROM tasks WHERE user_id=? AND completed=0 ORDER BY priority DESC LIMIT 3").all(uid) as any[];
  const habitStreak = db.prepare("SELECT COUNT(*) as n FROM habit_logs WHERE habit_id IN (SELECT id FROM habits WHERE user_id=?) AND date >= date('now','-6 days')").get(uid) as any;

  try {
    const client = new Anthropic({ apiKey });
    const resp = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 150,
      messages: [{ role: "user", content: `Give a 60-word morning briefing for ${user?.name || "the user"}. Yesterday: ${yesterdayTasks.done ?? 0}/${yesterdayTasks.total ?? 0} tasks done. Today's top tasks: ${todayPending.map((t: any) => t.text).join(", ") || "nothing yet"}. Habit log streak this week: ${habitStreak.n} days. Be warm, upbeat, specific. Start with "Good morning, ${user?.name || "there"}! 🌅"` }],
    });
    const briefing = resp.content[0].type === "text" ? resp.content[0].text : `Good morning, ${user?.name}! 🌅`;
    res.json({ briefing });
  } catch {
    res.json({ briefing: `Good morning, ${user?.name || "there"}! 🌅 Let's make today count!` });
  }
});

export default router;
