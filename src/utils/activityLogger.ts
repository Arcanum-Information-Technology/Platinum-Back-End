import type { Request } from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/database";
import { config } from "../config/env";
import type { AuthPayload } from "../middleware/auth";

export interface ActivityActor {
  name: string;
  email: string | null;
}

export function getClientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  const raw =
    (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(",")[0]) ||
    req.ip ||
    req.socket?.remoteAddress ||
    "127.0.0.1";
  return raw.trim().replace(/^::ffff:/, "");
}

export function getActorFromRequest(req: Request): ActivityActor {
  const token = req.cookies?.admin_token;
  if (!token) {
    return { name: "System / Visitor", email: null };
  }
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as AuthPayload;
    return {
      name: "Administrator",
      email: decoded.email ?? null,
    };
  } catch {
    return { name: "System / Visitor", email: null };
  }
}

export async function recordActivity(
  req: Request,
  action: string,
  description: string,
  overrideActor?: ActivityActor
): Promise<void> {
  try {
    const actor = overrideActor ?? getActorFromRequest(req);
    const ip = getClientIp(req);
    await pool.query(
      `INSERT INTO activity_logs (actor_name, actor_email, action, description, ip_address)
       VALUES (?, ?, ?, ?, ?)`,
      [actor.name, actor.email, action, description, ip]
    );
  } catch (err) {
    console.warn("Activity log insert skipped:", (err as Error).message);
  }
}
