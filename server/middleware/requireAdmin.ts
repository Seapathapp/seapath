import type { Request, Response, NextFunction } from "express";

/**
 * Middleware that requires a valid ADMIN_SECRET in the Authorization header.
 * Usage: Authorization: Bearer <ADMIN_SECRET>
 *
 * If ADMIN_SECRET is not set in the environment, all admin requests are rejected.
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const secret = process.env.ADMIN_SECRET;

  if (!secret) {
    console.error("[Admin] ADMIN_SECRET is not set — admin endpoints are disabled.");
    res.status(503).json({ message: "Admin endpoints are not configured on this server." });
    return;
  }

  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token || token !== secret) {
    res.status(403).json({ message: "Forbidden — invalid or missing admin credentials." });
    return;
  }

  next();
}
