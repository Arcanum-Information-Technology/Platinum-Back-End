import type { Response, NextFunction } from "express";
import type { RowDataPacket } from "mysql2";
import { pool } from "../config/database";
import type { AuthRequest, AuthUserContext } from "../middleware/auth";
import { recordActivity } from "./activityLogger";

interface UserAuthRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  role: string;
  is_active: number;
}

export async function loadUserWithRbac(
  userId: number
): Promise<AuthUserContext | null> {
  const [users] = await pool.query<UserAuthRow[]>(
    "SELECT id, name, email, role, is_active FROM admin_users WHERE id = ? LIMIT 1",
    [userId]
  );
  const u = users[0];
  if (!u) return null;

  const [roleRows] = await pool.query<RowDataPacket[]>(
    `SELECT r.name FROM roles r
     JOIN user_roles ur ON ur.role_id = r.id
     WHERE ur.user_id = ?`,
    [userId]
  );

  const roles = roleRows.map((r) => String(r.name));
  if (roles.length === 0 && u.role) {
    roles.push(u.role === "SUPER_ADMIN" ? "Super Admin" : u.role);
  }

  const [permRows] = await pool.query<RowDataPacket[]>(
    `SELECT DISTINCT p.name FROM permissions p
     JOIN role_permissions rp ON rp.permission_id = p.id
     JOIN user_roles ur ON ur.role_id = rp.role_id
     WHERE ur.user_id = ?`,
    [userId]
  );

  return {
    userId: u.id,
    name: u.name,
    email: u.email,
    role: roles[0] ?? u.role,
    roles,
    permissions: permRows.map((p) => String(p.name)),
    isActive: Boolean(u.is_active),
  };
}

export function hasRole(
  user: AuthUserContext | undefined,
  roleName: string
): boolean {
  if (!user) return false;
  return user.roles.includes(roleName) || user.role === roleName;
}

export function hasPermission(
  user: AuthUserContext | undefined,
  permission: string
): boolean {
  if (!user || !user.isActive) return false;
  if (hasRole(user, "Super Admin") || hasRole(user, "SUPER_ADMIN")) return true;
  return user.permissions.includes(permission);
}

export function canAccessAdmin(user: AuthUserContext | undefined): boolean {
  return Boolean(user && user.isActive);
}

export function requirePermission(permission: string) {
  return async (
    req: AuthRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    if (!hasPermission(req.user, permission)) {
      await recordActivity(
        req,
        "unauthorized_attempt",
        `Unauthorized attempt on ${req.method} ${req.originalUrl} (requires ${permission})`
      );
      res.status(403).json({
        error: `Forbidden: missing permission '${permission}'`,
      });
      return;
    }
    next();
  };
}
