import { Router } from "express";
import bcrypt from "bcryptjs";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { pool } from "../config/database";
import { config } from "../config/env";
import { requireAuth, signAuthToken, type AuthRequest } from "../middleware/auth";
import { recordActivity } from "../utils/activityLogger";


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
}

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid email or password format" });
    return;
  }

  const [rows] = await pool.query<AdminUserRow[]>(
    "SELECT id, name, email, password_hash, role FROM admin_users WHERE email = ? LIMIT 1",
    [parsed.data.email]
  );

  const user = rows[0];
  if (!user || !(await bcrypt.compare(parsed.data.password, user.password_hash))) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = signAuthToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  res.cookie("admin_token", token, {
    httpOnly: true,
    sameSite: config.nodeEnv === "production" ? "none" : "lax",
    secure: config.nodeEnv === "production",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  await recordActivity(
    req,
    "login",
    `User ${user.name} logged into admin panel`,
    { name: user.name, email: user.email }
  );

  res.json({
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
});

router.post("/logout", async (req, res) => {
  await recordActivity(req, "logout", "User logged out of admin panel");
  res.clearCookie("admin_token");
  res.json({ ok: true });
});

router.get("/me", requireAuth, async (req: AuthRequest, res) => {
  const [rows] = await pool.query<AdminUserRow[]>(
    "SELECT id, name, email, role FROM admin_users WHERE id = ? LIMIT 1",
    [req.user!.userId]
  );
  res.json({ user: rows[0] ?? null });
});

export default router;
