import { Router, type Request, type Response, type NextFunction } from "express";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const adminPwd = process.env["ADMIN_PASSWORD"];
  if (!adminPwd) { res.status(500).json({ error: "Admin not configured" }); return; }
  const provided = (req.headers["x-admin-password"] as string) || (req.query["pwd"] as string);
  if (provided !== adminPwd) { res.status(401).json({ error: "Invalid admin password" }); return; }
  next();
}

router.post("/admin/track-visit", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const { page } = req.body as { page: string };
  if (page) db.prepare("INSERT INTO page_visits (user_id, page) VALUES (?, ?)").run(uid, page);
  res.json({ ok: true });
});

router.post("/admin/verify", (req, res) => {
  const adminPwd = process.env["ADMIN_PASSWORD"];
  const { password } = req.body as { password: string };
  if (!adminPwd || password !== adminPwd) { res.status(401).json({ error: "Invalid password" }); return; }
  res.json({ ok: true });
});

router.get("/admin/stats", requireAdmin, (req, res) => {
  const totalUsers = (db.prepare("SELECT COUNT(*) as n FROM users").get() as any).n;
  const activeToday = (db.prepare("SELECT COUNT(DISTINCT user_id) as n FROM page_visits WHERE date(visited_at)=date('now')").get() as any).n;
  const proUsers = db.prepare("SELECT id, name, email, created_at FROM users WHERE plan='pro' ORDER BY created_at DESC").all() as any[];
  const featureUsage = db.prepare("SELECT page, COUNT(*) as visits FROM page_visits WHERE visited_at>=datetime('now','-6 days') GROUP BY page ORDER BY visits DESC LIMIT 12").all() as any[];
  const dailySignups = db.prepare("SELECT date(created_at) as day, COUNT(*) as count FROM users WHERE created_at>=datetime('now','-29 days') GROUP BY day ORDER BY day ASC").all() as any[];
  const totalTasks = (db.prepare("SELECT COUNT(*) as n FROM tasks WHERE completed=1").get() as any).n;
  const totalExpenses = (db.prepare("SELECT COUNT(*) as n FROM expenses").get() as any).n;
  const totalTeams = (db.prepare("SELECT COUNT(*) as n FROM teams").get() as any).n;

  res.json({ totalUsers, activeToday, proUsers, featureUsage, dailySignups, totalTasks, totalExpenses, totalTeams });
});

export default router;
