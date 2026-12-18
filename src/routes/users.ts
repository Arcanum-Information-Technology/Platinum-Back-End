import { Router } from "express";
import bcrypt from "bcryptjs";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { z } from "zod";
import { pool } from "../config/database";
import { requireAuth, type AuthRequest } from "../middleware/auth";
import { hasRole, requirePermission } from "../utils/rbac";
import { recordActivity } from "../utils/activityLogger";
import {
  countActiveSuperAdmins,
  isTargetSuperAdmin,
  mapStaffUser,
  queryPaginatedStaff,
  type StaffUserRow,
} from "./usersHelpers";

const router = Router();

const createUserSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  roleId: z.number().int().positive(),
  isActive: z.boolean().optional().default(true),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.string().trim().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters").optional().or(z.literal("")),
  roleId: z.number().int().positive(),
  isActive: z.boolean(),
});

router.get("/roles", requireAuth, async (_req, res) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT r.id, r.name, r.description, COUNT(rp.permission_id) AS permissionsCount
     FROM roles r
     LEFT JOIN role_permissions rp ON rp.role_id = r.id
     GROUP BY r.id ORDER BY r.id ASC`
  );
  res.json(rows);
});

router.get("/", requireAuth, requirePermission("users.view"), async (req, res) => {
  const result = await queryPaginatedStaff({
    search: typeof req.query.search === "string" ? req.query.search.trim() : "",
    roleFilter: typeof req.query.role === "string" ? req.query.role.trim() : "",
    statusFilter: typeof req.query.status === "string" ? req.query.status.trim() : "",
    page: Math.max(1, Number(req.query.page) || 1),
    limit: Math.min(50, Math.max(1, Number(req.query.limit) || 15)),
  });
  res.json(result);
});

router.get("/:id", requireAuth, requirePermission("users.view"), async (req, res) => {
  const id = Number(req.params.id);
  const [rows] = await pool.query<StaffUserRow[]>(
    `SELECT u.id, u.name, u.email, u.role, u.is_active, u.created_at, u.updated_at, r.id AS role_id, r.name AS role_name
     FROM admin_users u LEFT JOIN user_roles ur ON ur.user_id = u.id LEFT JOIN roles r ON r.id = ur.role_id
     WHERE u.id = ? LIMIT 1`,
    [id]
  );
  if (!rows[0]) {
    res.status(404).json({ error: "Staff account not found" });
    return;
  }
  const [perms] = await pool.query<RowDataPacket[]>(
    `SELECT p.name FROM permissions p JOIN role_permissions rp ON rp.permission_id = p.id
     JOIN user_roles ur ON ur.role_id = rp.role_id WHERE ur.user_id = ?`,
    [id]
  );
  res.json({ ...mapStaffUser(rows[0]), permissions: perms.map((p) => String(p.name)) });
});

router.post("/", requireAuth, requirePermission("users.create"), async (req: AuthRequest, res) => {
  const parsed = createUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Validation failed" });
    return;
  }
  const d = parsed.data;
  const [dup] = await pool.query<RowDataPacket[]>("SELECT id FROM admin_users WHERE email = ? LIMIT 1", [d.email]);
  if (dup[0]) {
    res.status(409).json({ error: "Email address is already in use" });
    return;
  }
  const [roleRows] = await pool.query<RowDataPacket[]>("SELECT id, name FROM roles WHERE id = ? LIMIT 1", [d.roleId]);
  if (!roleRows[0]) {
    res.status(400).json({ error: "Selected role does not exist" });
    return;
  }
  const roleName = String(roleRows[0].name);
  if (roleName === "Super Admin" && !hasRole(req.user, "Super Admin")) {
    res.status(403).json({ error: "Only a Super Admin can assign the Super Admin role" });
    return;
  }

  const hash = await bcrypt.hash(d.password, 10);
  const [ins] = await pool.query<ResultSetHeader>(
    "INSERT INTO admin_users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?)",
    [d.name, d.email, hash, roleName, d.isActive]
  );
  await pool.query("INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)", [ins.insertId, d.roleId]);
  await recordActivity(req, "user_created", `Admin #${req.user!.userId} created staff #${ins.insertId} (${d.email}) as ${roleName}`);
  res.status(201).json({ id: ins.insertId, name: d.name, email: d.email, role: roleName, isActive: d.isActive });
});

router.put("/:id", requireAuth, requirePermission("users.update"), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const parsed = updateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Validation failed" });
    return;
  }
  const d = parsed.data;
  const [dup] = await pool.query<RowDataPacket[]>("SELECT id FROM admin_users WHERE email = ? AND id != ? LIMIT 1", [d.email, id]);
  if (dup[0]) {
    res.status(409).json({ error: "Email address is already in use by another account" });
    return;
  }
  const [roleRows] = await pool.query<RowDataPacket[]>("SELECT id, name FROM roles WHERE id = ? LIMIT 1", [d.roleId]);
  if (!roleRows[0]) {
    res.status(400).json({ error: "Selected role does not exist" });
    return;
  }
  const nextRoleName = String(roleRows[0].name);
  const targetIsSuper = await isTargetSuperAdmin(id);
  if (id === req.user!.userId && !hasRole(req.user, "Super Admin") && nextRoleName !== req.user!.role) {
    res.status(403).json({ error: "You cannot change your own role" });
    return;
  }
  if (targetIsSuper && (!d.isActive || nextRoleName !== "Super Admin") && (await countActiveSuperAdmins(id)) === 0) {
    res.status(400).json({ error: "Cannot suspend or demote the last active Super Admin" });
    return;
  }
  if (nextRoleName === "Super Admin" && !hasRole(req.user, "Super Admin")) {
    res.status(403).json({ error: "Only a Super Admin can assign the Super Admin role" });
    return;
  }

  const [prevRows] = await pool.query<RowDataPacket[]>("SELECT role, is_active FROM admin_users WHERE id = ? LIMIT 1", [id]);
  if (d.password && d.password.trim()) {
    const hash = await bcrypt.hash(d.password, 10);
    await pool.query("UPDATE admin_users SET name = ?, email = ?, password_hash = ?, role = ?, is_active = ? WHERE id = ?", [d.name, d.email, hash, nextRoleName, d.isActive, id]);
  } else {
    await pool.query("UPDATE admin_users SET name = ?, email = ?, role = ?, is_active = ? WHERE id = ?", [d.name, d.email, nextRoleName, d.isActive, id]);
  }
  await pool.query("DELETE FROM user_roles WHERE user_id = ?", [id]);
  await pool.query("INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)", [id, d.roleId]);

  await recordActivity(req, "user_updated", `Admin #${req.user!.userId} updated staff #${id} (${d.email})`);
  if (prevRows[0] && prevRows[0].role !== nextRoleName) {
    await recordActivity(req, "user_role_changed", `Admin #${req.user!.userId} changed staff #${id} role to ${nextRoleName}`);
  }
  if (prevRows[0] && Boolean(prevRows[0].is_active) !== d.isActive) {
    await recordActivity(req, d.isActive ? "user_activated" : "user_suspended", `Admin #${req.user!.userId} ${d.isActive ? "activated" : "suspended"} staff #${id}`);
  }
  res.json({ ok: true });
});

router.patch("/:id/status", requireAuth, requirePermission("users.update"), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const isActive = Boolean(req.body?.isActive);
  if (id === req.user!.userId && !isActive) {
    res.status(400).json({ error: "You cannot suspend your own account" });
    return;
  }
  if (!isActive && (await isTargetSuperAdmin(id)) && (await countActiveSuperAdmins(id)) === 0) {
    res.status(400).json({ error: "Cannot suspend the last active Super Admin" });
    return;
  }
  await pool.query("UPDATE admin_users SET is_active = ? WHERE id = ?", [isActive, id]);
  await recordActivity(req, isActive ? "user_activated" : "user_suspended", `Admin #${req.user!.userId} ${isActive ? "activated" : "suspended"} staff #${id}`);
  res.json({ ok: true, isActive });
});

router.delete("/:id", requireAuth, requirePermission("users.delete"), async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (id === req.user!.userId) {
    res.status(400).json({ error: "You cannot delete your own account" });
    return;
  }
  if ((await isTargetSuperAdmin(id)) && (await countActiveSuperAdmins(id)) === 0) {
    res.status(400).json({ error: "Cannot delete the last active Super Admin" });
    return;
  }
  await pool.query("DELETE FROM admin_users WHERE id = ?", [id]);
  await recordActivity(req, "user_deleted", `Admin #${req.user!.userId} deleted staff #${id}`);
  res.json({ ok: true });
});

export default router;
