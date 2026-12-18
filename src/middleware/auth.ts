import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { config } from "../config/env";
import { loadUserWithRbac } from "../utils/rbac";

export interface AuthPayload {
  userId: number;
  email: string;
  role: string;
}

export interface AuthUserContext extends AuthPayload {
  name: string;
  roles: string[];
  permissions: string[];
  isActive: boolean;
}

export interface AuthRequest extends Request {
  user?: AuthUserContext;
}

export function signAuthToken(payload: AuthPayload): string {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: "7d" });
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = req.cookies?.admin_token;
  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as AuthPayload;
    const user = await loadUserWithRbac(decoded.userId);
    if (!user) {
      res.status(401).json({ error: "Account not found" });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({
        error: "Your account has been suspended. Please contact a Super Admin.",
      });
      return;
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired session" });
  }
}
