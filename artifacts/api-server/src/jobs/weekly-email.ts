import cron from "node-cron";
import nodemailer from "nodemailer";
import db from "../lib/db.js";
import { logger } from "../lib/logger.js";

function escText(s: string) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function generateEmailHtml(name: string, stats: { tasksDone: number; totalTasks: number; sessions: number; netSavings: number; badges: number; habitDays: number }): string {
  const net = stats.netSavings >= 0 ? `+₹${stats.netSavings.toFixed(2)}` : `-₹${Math.abs(stats.netSavings).toFixed(2)}`;
  const netColor = stats.netSavings >= 0 ? "#10b981" : "#ef4444";
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Your FocusFlow Weekly Report</title></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Inter',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px;">
<table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:20px;overflow:hidden;box-shadow:0 4px 32px rgba(0,0,0,.10);">
  <tr><td style="background:linear-gradient(135deg,#6366f1 0%,#8b5cf6 100%);padding:40px;text-align:center;">
    <div style="font-size:2.5rem;margin-bottom:8px;">⚡</div>
    <h1 style="color:#fff;font-size:1.6rem;font-weight:800;margin:0 0 8px;letter-spacing:-.5px;">Your Weekly Report</h1>
    <p style="color:rgba(255,255,255,.85);margin:0;font-size:1rem;">Hey ${escText(name)}, here's how your week went!</p>
  </td></tr>
  <tr><td style="padding:36px 40px;">
    <table width="100%" cellpadding="0" cellspacing="0"><tr>
      <td width="48%" style="background:#f1f5f9;border-radius:14px;padding:22px;text-align:center;">
        <div style="font-size:2.2rem;font-weight:900;color:#6366f1;margin-bottom:4px;">${stats.tasksDone}/${stats.totalTasks}</div>
        <div style="font-size:.75rem;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.5px;">Tasks Done</div>
      </td>
      <td width="4%"></td>
      <td width="48%" style="background:#f1f5f9;border-radius:14px;padding:22px;text-align:center;">
        <div style="font-size:2.2rem;font-weight:900;color:#f59e0b;margin-bottom:4px;">${stats.sessions}</div>
        <div style="font-size:.75rem;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.5px;">Focus Sessions</div>
      </td>
    </tr></table>
    <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;"><tr>
      <td width="48%" style="background:#f1f5f9;border-radius:14px;padding:22px;text-align:center;">
        <div style="font-size:2.2rem;font-weight:900;color:${netColor};margin-bottom:4px;">${net}</div>
        <div style="font-size:.75rem;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.5px;">Net Savings</div>
      </td>
      <td width="4%"></td>
      <td width="48%" style="background:#f1f5f9;border-radius:14px;padding:22px;text-align:center;">
        <div style="font-size:2.2rem;font-weight:900;color:#8b5cf6;margin-bottom:4px;">${stats.badges}</div>
        <div style="font-size:.75rem;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.5px;">Badges Earned</div>
      </td>
    </tr></table>
    ${stats.habitDays >= 5 ? `<div style="background:#ecfdf5;border:2px solid #86efac;border-radius:14px;padding:18px;text-align:center;margin-top:20px;"><span style="font-size:1.8rem;">🔥</span><span style="font-weight:700;color:#065f46;margin-left:10px;font-size:1rem;">${stats.habitDays}-day habit streak! Incredible consistency!</span></div>` : ""}
    ${stats.sessions >= 10 ? `<div style="background:#eff6ff;border:2px solid #93c5fd;border-radius:14px;padding:18px;text-align:center;margin-top:14px;"><span style="font-size:1.8rem;">⚡</span><span style="font-weight:700;color:#1e40af;margin-left:10px;font-size:1rem;">${stats.sessions} focus sessions this week — you're on fire!</span></div>` : ""}
    <div style="text-align:center;margin-top:32px;">
      <a style="background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;text-decoration:none;padding:16px 40px;border-radius:14px;font-weight:700;font-size:1rem;display:inline-block;letter-spacing:.2px;">Open FocusFlow →</a>
    </div>
    <p style="text-align:center;color:#94a3b8;font-size:.75rem;margin-top:28px;margin-bottom:0;">You received this weekly summary as a FocusFlow member.<br>Keep building, keep growing. 🚀</p>
  </td></tr>
  <tr><td style="background:#f1f5f9;padding:20px;text-align:center;">
    <p style="color:#64748b;font-size:.8rem;margin:0;">FocusFlow · Productivity for Student-Entrepreneurs</p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

export default function setupWeeklyEmailJob(): void {
  const hasSmtp = !!(process.env["SMTP_HOST"] && process.env["SMTP_USER"] && process.env["SMTP_PASS"]);

  if (!hasSmtp) {
    logger.info("SMTP not configured — weekly email job disabled. Set SMTP_HOST, SMTP_USER, SMTP_PASS to enable.");
    return;
  }

  cron.schedule("0 8 * * 0", async () => {
    logger.info("Running weekly email job (Sunday 8am)");

    const transporter = nodemailer.createTransport({
      host: process.env["SMTP_HOST"],
      port: parseInt(process.env["SMTP_PORT"] || "587"),
      secure: process.env["SMTP_PORT"] === "465",
      auth: { user: process.env["SMTP_USER"], pass: process.env["SMTP_PASS"] },
    });

    const users = db.prepare("SELECT id, name, email FROM users").all() as any[];
    logger.info({ count: users.length }, "Sending weekly emails");

    for (const user of users) {
      try {
        const tasksDone = (db.prepare("SELECT COUNT(*) as n FROM tasks WHERE user_id=? AND completed=1 AND created_at>=datetime('now','-6 days')").get(user.id) as any).n;
        const totalTasks = (db.prepare("SELECT COUNT(*) as n FROM tasks WHERE user_id=? AND created_at>=datetime('now','-6 days')").get(user.id) as any).n;
        const sessions = (db.prepare("SELECT COALESCE(SUM(count),0) as n FROM focus_sessions WHERE user_id=? AND date>=date('now','-6 days')").get(user.id) as any).n;
        const bal = db.prepare("SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE 0 END),0) as i, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) as e FROM expenses WHERE user_id=? AND created_at>=datetime('now','-6 days')").get(user.id) as any;
        const badges = (db.prepare("SELECT COUNT(*) as n FROM badges WHERE user_id=?").get(user.id) as any).n;
        const habitDays = (db.prepare("SELECT COUNT(DISTINCT date) as n FROM habit_logs WHERE habit_id IN (SELECT id FROM habits WHERE user_id=?) AND date>=date('now','-6 days')").get(user.id) as any).n;

        const html = generateEmailHtml(user.name, { tasksDone, totalTasks, sessions, netSavings: (bal.i ?? 0) - (bal.e ?? 0), badges, habitDays });

        await transporter.sendMail({
          from: process.env["SMTP_FROM"] || process.env["SMTP_USER"],
          to: user.email,
          subject: `📊 ${user.name}, your FocusFlow weekly summary is ready`,
          html,
        });

        logger.info({ userId: user.id }, "Weekly email sent");
      } catch (err) {
        logger.error({ userId: user.id, err }, "Failed to send weekly email");
      }
    }
  });

  logger.info("Weekly email job scheduled — every Sunday at 8:00 AM");
}
