import { Router } from "express";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

export const BADGE_DEFS = [
  { key: "first_task",  icon: "✅", name: "First Step",        desc: "Complete your first task" },
  { key: "task_10",     icon: "🎯", name: "Task Master",        desc: "Complete 10 tasks" },
  { key: "task_50",     icon: "🏆", name: "Productivity Pro",   desc: "Complete 50 tasks" },
  { key: "habit_7",     icon: "🔥", name: "Habit Streak",       desc: "7-day habit streak" },
  { key: "habit_30",    icon: "💎", name: "Habit Champion",     desc: "30-day habit streak" },
  { key: "focus_5",     icon: "⚡", name: "Focus Beast",        desc: "5 focus sessions in one day" },
  { key: "saver_500",   icon: "💰", name: "Saver",              desc: "Save ₹500 net balance" },
  { key: "goal_first",  icon: "🎉", name: "Goal Getter",        desc: "Complete your first goal" },
  { key: "goal_5",      icon: "🌟", name: "Achiever",           desc: "Complete 5 goals" },
  { key: "journal_7",   icon: "📖", name: "Reflector",          desc: "Write journal 7 days in a row" },
];

export function awardBadges(userId: number): string[] {
  const newly: string[] = [];

  const tasksDone = (db.prepare("SELECT COUNT(*) as n FROM tasks WHERE user_id=? AND completed=1").get(userId) as any).n;
  if (tasksDone >= 1)  newly.push("first_task");
  if (tasksDone >= 10) newly.push("task_10");
  if (tasksDone >= 50) newly.push("task_50");

  const habits = db.prepare("SELECT id FROM habits WHERE user_id=?").all(userId) as any[];
  for (const h of habits) {
    const s7 = (db.prepare("SELECT COUNT(*) as n FROM habit_logs WHERE habit_id=? AND date >= date('now','-6 days')").get(h.id) as any).n;
    if (s7 >= 7) { newly.push("habit_7"); break; }
  }
  for (const h of habits) {
    const s30 = (db.prepare("SELECT COUNT(*) as n FROM habit_logs WHERE habit_id=? AND date >= date('now','-29 days')").get(h.id) as any).n;
    if (s30 >= 30) { newly.push("habit_30"); break; }
  }

  const savings = db.prepare("SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) as i, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) as e FROM expenses WHERE user_id=?").get(userId) as any;
  if ((savings.i - savings.e) >= 500) newly.push("saver_500");

  const goalsDone = (db.prepare("SELECT COUNT(*) as n FROM goals WHERE user_id=? AND current>=target AND target>0").get(userId) as any).n;
  if (goalsDone >= 1) newly.push("goal_first");
  if (goalsDone >= 5) newly.push("goal_5");

  const journalDays = (db.prepare("SELECT COUNT(*) as n FROM journal WHERE user_id=? AND date >= date('now','-6 days')").get(userId) as any).n;
  if (journalDays >= 7) newly.push("journal_7");

  const newlyAwarded: string[] = [];
  for (const key of newly) {
    const result = db.prepare("INSERT OR IGNORE INTO badges (user_id, badge_key) VALUES (?, ?)").run(userId, key);
    if (result.changes > 0) newlyAwarded.push(key);
  }
  return newlyAwarded;
}

router.get("/badges", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  awardBadges(uid);
  const rows = db.prepare("SELECT badge_key, unlocked_at FROM badges WHERE user_id=?").all(uid) as any[];
  const earnedMap = Object.fromEntries(rows.map((r: any) => [r.badge_key, r.unlocked_at]));
  res.json(BADGE_DEFS.map(b => ({ ...b, unlocked: !!earnedMap[b.key], unlocked_at: earnedMap[b.key] || null })));
});

router.post("/badges/check", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const newlyAwarded = awardBadges(uid);
  const defs = BADGE_DEFS.filter(b => newlyAwarded.includes(b.key));
  res.json({ newBadges: defs });
});

export default router;
