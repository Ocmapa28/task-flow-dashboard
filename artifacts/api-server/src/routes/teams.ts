import { Router } from "express";
import crypto from "crypto";
import db from "../lib/db.js";
import { requireAuth } from "../lib/auth.js";

const router = Router();

router.post("/teams", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const { name } = req.body as { name: string };
  if (!name?.trim()) { res.status(400).json({ error: "Team name required" }); return; }

  const existing = db.prepare("SELECT id FROM team_members WHERE user_id=?").get(uid);
  if (existing) { res.status(400).json({ error: "You are already in a team. Leave your current team first." }); return; }

  const inviteCode = crypto.randomBytes(4).toString("hex").toUpperCase();
  const result = db.prepare("INSERT INTO teams (name, invite_code, owner_id) VALUES (?, ?, ?)").run(name.trim(), inviteCode, uid);
  db.prepare("INSERT INTO team_members (team_id, user_id) VALUES (?, ?)").run(result.lastInsertRowid, uid);
  const team = db.prepare("SELECT * FROM teams WHERE id=?").get(result.lastInsertRowid);
  res.json({ team });
});

router.get("/teams/my", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const membership = db.prepare("SELECT team_id FROM team_members WHERE user_id=?").get(uid) as any;
  if (!membership) { res.json({ team: null }); return; }
  const team = db.prepare("SELECT * FROM teams WHERE id=?").get(membership.team_id);
  res.json({ team });
});

router.post("/teams/join", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const { inviteCode } = req.body as { inviteCode: string };
  if (!inviteCode) { res.status(400).json({ error: "Invite code required" }); return; }

  const team = db.prepare("SELECT * FROM teams WHERE invite_code=?").get(inviteCode.toUpperCase().trim()) as any;
  if (!team) { res.status(404).json({ error: "Team not found. Check the invite code." }); return; }

  const existing = db.prepare("SELECT id FROM team_members WHERE user_id=?").get(uid);
  if (existing) { res.status(400).json({ error: "Already in a team. Leave your current team first." }); return; }

  db.prepare("INSERT OR IGNORE INTO team_members (team_id, user_id) VALUES (?, ?)").run(team.id, uid);
  res.json({ team });
});

router.delete("/teams/leave", requireAuth, (req, res) => {
  const uid = req.session.userId!;
  const membership = db.prepare("SELECT tm.id, tm.team_id, t.owner_id FROM team_members tm JOIN teams t ON t.id=tm.team_id WHERE tm.user_id=?").get(uid) as any;
  if (!membership) { res.status(404).json({ error: "You are not in a team." }); return; }

  if (membership.owner_id === uid) {
    db.prepare("DELETE FROM teams WHERE id=?").run(membership.team_id);
  } else {
    db.prepare("DELETE FROM team_members WHERE user_id=?").run(uid);
  }
  res.json({ ok: true });
});

router.get("/teams/:id/dashboard", requireAuth, (req, res) => {
  const teamId = parseInt(req.params["id"] as string);
  const uid = req.session.userId!;

  const membership = db.prepare("SELECT id FROM team_members WHERE team_id=? AND user_id=?").get(teamId, uid);
  if (!membership) { res.status(403).json({ error: "Not a team member" }); return; }

  const members = db.prepare(`
    SELECT u.id, u.name,
      (SELECT COUNT(*) FROM tasks WHERE user_id=u.id AND completed=1 AND date(created_at)=date('now')) as tasks_today,
      (SELECT COUNT(*) FROM tasks WHERE user_id=u.id AND completed=1 AND created_at>=date('now','-6 days')) as tasks_week,
      (SELECT COALESCE(SUM(count),0) FROM focus_sessions WHERE user_id=u.id AND date=date('now')) as sessions_today,
      (SELECT COALESCE(SUM(count),0) FROM focus_sessions WHERE user_id=u.id AND date>=date('now','-6 days')) as sessions_week
    FROM users u
    JOIN team_members tm ON u.id=tm.user_id
    WHERE tm.team_id=?
    ORDER BY sessions_today DESC, tasks_today DESC
  `).all(teamId) as any[];

  res.json({ members });
});

router.get("/teams/:id/leaderboard", requireAuth, (req, res) => {
  const teamId = parseInt(req.params["id"] as string);
  const uid = req.session.userId!;

  const membership = db.prepare("SELECT id FROM team_members WHERE team_id=? AND user_id=?").get(teamId, uid);
  if (!membership) { res.status(403).json({ error: "Not a team member" }); return; }

  const leaderboard = db.prepare(`
    SELECT u.id, u.name,
      COALESCE(SUM(fs.count), 0) as weekly_sessions,
      COALESCE(SUM(fs.count), 0) * 25 as weekly_focus_minutes,
      (SELECT COUNT(*) FROM tasks WHERE user_id=u.id AND completed=1 AND created_at>=date('now','-6 days')) as weekly_tasks
    FROM users u
    JOIN team_members tm ON u.id=tm.user_id
    LEFT JOIN focus_sessions fs ON u.id=fs.user_id AND fs.date>=date('now','-6 days')
    WHERE tm.team_id=?
    GROUP BY u.id
    ORDER BY weekly_sessions DESC, weekly_tasks DESC
  `).all(teamId) as any[];

  res.json({ leaderboard });
});

export default router;
