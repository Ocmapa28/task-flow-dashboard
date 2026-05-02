import type { Request, Response, NextFunction } from "express";
import crypto from "crypto";

declare module "express-session" {
  interface SessionData {
    userId?: number;
  }
}

// In-memory token store (persists for server lifetime; fine for this app)
const tokenStore = new Map<string, number>(); // token → userId

export function generateToken(userId: number): string {
  const token = crypto.randomBytes(32).toString("hex");
  tokenStore.set(token, userId);
  return token;
}

export function revokeToken(token: string): void {
  tokenStore.delete(token);
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  // 1. Try session cookie
  let userId = req.session?.userId;

  // 2. Fallback to Bearer token (works when cookies are blocked in iframes)
  if (!userId) {
    const authHeader = (req.headers["authorization"] as string) || "";
    if (authHeader.startsWith("Bearer ")) {
      userId = tokenStore.get(authHeader.slice(7));
      // Re-attach to session so routes don't need to change
      if (userId && req.session) req.session.userId = userId;
    }
  }

  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}
