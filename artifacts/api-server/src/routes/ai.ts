import { Router } from "express";
import Anthropic from "@anthropic-ai/sdk";
import db from "../lib/db.js";

const router = Router();

router.post("/ai/chat", async (req, res) => {
  const { message, context } = req.body;
  if (!message) { res.status(400).json({ error: "message required" }); return; }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) { res.status(500).json({ error: "ANTHROPIC_API_KEY not configured" }); return; }

  const client = new Anthropic({ apiKey });

  // Build context from DB
  const tasks = db.prepare("SELECT text, tag, completed FROM tasks ORDER BY created_at DESC LIMIT 20").all() as any[];
  const balance = db.prepare(
    "SELECT SUM(CASE WHEN type='income' THEN amount ELSE -amount END) as bal FROM expenses WHERE date(created_at)=date('now')"
  ).get() as any;
  const pendingCount = tasks.filter((t: any) => !t.completed).length;
  const doneCount = tasks.filter((t: any) => t.completed).length;

  const systemPrompt = `You are an AI Daily Coach inside FocusFlow, a personal productivity app.
Current user context:
- Tasks today: ${doneCount} done, ${pendingCount} pending
- Pending tasks: ${tasks.filter((t:any)=>!t.completed).map((t:any)=>`${t.text} [${t.tag}]`).join(", ") || "none"}
- Today's balance: ₹${(balance?.bal ?? 0).toFixed(2)}
- Sessions today: ${context?.sessions ?? 0}

Be concise, motivational, and actionable. Use bullet points when listing. Keep responses under 200 words.`;

  try {
    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      system: systemPrompt,
      messages: [{ role: "user", content: message }],
    });

    const text = response.content[0].type === "text" ? response.content[0].text : "";
    res.json({ reply: text });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "AI error" });
  }
});

export default router;
