import { Router } from "express";
import bcrypt from "bcryptjs";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { pool } from "../config/database";
import { config } from "../config/env";
import { requireAuth, signAuthToken, type AuthRequest } from "../middleware/auth";
import { recordActivity } from "../utils/activityLogger";
import { loadUserWithRbac } from "../utils/rbac";


const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: (config.nodeEnv === "production" ? "none" : "lax") as "none" | "lax",
  secure: config.nodeEnv === "production",
  path: "/",
};

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

interface AdminUserRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  is_active: number;
}

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid email or password format" });
    return;
  }

  const [rows] = await pool.query<AdminUserRow[]>(
    "SELECT id, name, email, password_hash, role, is_active FROM admin_users WHERE email = ? LIMIT 1",
    [parsed.data.email]
  );

  const user = rows[0];
  if (!user || !(await bcrypt.compare(parsed.data.password, user.password_hash))) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  if (!user.is_active) {
    res.status(403).json({
      error: "Your account has been suspended. Please contact a Super Admin.",
    });
    return;
  }

  const rbacUser = await loadUserWithRbac(user.id);
  const token = signAuthToken({
    userId: user.id,
    email: user.email,
    role: rbacUser?.role ?? user.role,
  });

  res.cookie("admin_token", token, {
    ...AUTH_COOKIE_OPTIONS,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  await recordActivity(
    req,
    "login",
    `User ${user.name} logged into admin panel`,
    { name: user.name, email: user.email }
  );

  res.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: rbacUser?.role ?? user.role,
      roles: rbacUser?.roles ?? [user.role],
      permissions: rbacUser?.permissions ?? [],
    },
  });
});

router.post("/logout", async (req, res) => {
  await recordActivity(req, "logout", "User logged out of admin panel");
  res.clearCookie("admin_token", AUTH_COOKIE_OPTIONS);
  res.json({ ok: true });
});

router.get("/me", requireAuth, async (req: AuthRequest, res) => {
  const u = req.user!;
  res.json({
    user: {
      id: u.userId,
      name: u.name,
      email: u.email,
      role: u.role,
      roles: u.roles,
      permissions: u.permissions,
      isActive: u.isActive,
    },
  });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6),
});

router.put("/password", requireAuth, async (req: AuthRequest, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "New password must be at least 6 characters" });
    return;
  }

  const [rows] = await pool.query<AdminUserRow[]>(
    "SELECT id, name, email, password_hash FROM admin_users WHERE id = ? LIMIT 1",
    [req.user!.userId]
  );
  const user = rows[0];
  if (
    !user ||
    !(await bcrypt.compare(parsed.data.currentPassword, user.password_hash))
  ) {
    res.status(401).json({ error: "Current password is incorrect" });
    return;
  }

  const nextHash = await bcrypt.hash(parsed.data.newPassword, 10);
  await pool.query("UPDATE admin_users SET password_hash = ? WHERE id = ?", [
    nextHash,
    user.id,
  ]);
  await recordActivity(
    req,
    "password_changed",
    `Admin '${user.email}' updated their password`,
    { name: user.name, email: user.email }
  );
  res.json({ ok: true });
});

export default router;
