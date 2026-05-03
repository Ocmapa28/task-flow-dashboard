import { Router } from "express";
import bcrypt from "bcryptjs";
import db from "../lib/db.js";
import { requireAuth, generateToken, revokeToken } from "../lib/auth.js";

const router = Router();

function safeUser(user: any) {
  return { id: user.id, name: user.name, email: user.email, plan: user.plan ?? "free", created_at: user.created_at };
}

router.post("/auth/signup", async (req, res) => {
  const { name, email, password } = req.body as { name: string; email: string; password: string };
  if (!name || !email || !password) { res.status(400).json({ error: "All fields required" }); return; }
  if (password.length < 6) { res.status(400).json({ error: "Password must be at least 6 characters" }); return; }

  const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email.toLowerCase());
  if (existing) { res.status(409).json({ error: "Email already registered" }); return; }

  const hash = await bcrypt.hash(password, 10);
  const result = db.prepare("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)").run(name, email.toLowerCase(), hash);
  const userId = Number(result.lastInsertRowid);
  req.session.userId = userId;
  const token = generateToken(userId);
  const user = db.prepare("SELECT id, name, email, plan, created_at FROM users WHERE id = ?").get(userId) as any;
  res.status(201).json({ user: safeUser(user), token });
});

router.post("/auth/login", async (req, res) => {
  const { email, password } = req.body as { email: string; password: string };
  if (!email || !password) { res.status(400).json({ error: "Email and password required" }); return; }

  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email.toLowerCase()) as any;
  if (!user) { res.status(401).json({ error: "Invalid email or password" }); return; }

  const match = await bcrypt.compare(password, user.password_hash);
  if (!match) { res.status(401).json({ error: "Invalid email or password" }); return; }

  req.session.userId = user.id;
  const token = generateToken(user.id);
  res.json({ user: safeUser(user), token });
});

router.post("/auth/logout", (req, res) => {
  const authHeader = (req.headers["authorization"] as string) || "";
  if (authHeader.startsWith("Bearer ")) revokeToken(authHeader.slice(7));
  req.session.destroy(() => {});
  res.json({ ok: true });
});

router.get("/auth/me", requireAuth, (req, res) => {
  const user = db.prepare("SELECT id, name, email, plan, created_at FROM users WHERE id = ?").get(req.session.userId) as any;
  if (!user) { res.status(401).json({ error: "User not found" }); return; }
  res.json({ user: safeUser(user) });
});

export default router;
