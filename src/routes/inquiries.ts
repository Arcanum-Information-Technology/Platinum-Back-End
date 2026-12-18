import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { pool } from "../config/database";
import { recordActivity } from "../utils/activityLogger";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../utils/rbac";


const router = Router();

const createInquirySchema = z.object({
  type: z.enum(["franchise", "catering", "contact"]),
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional().default(""),
  subject: z.string().min(1),
  message: z.string().optional().default(""),
  meta: z.string().optional(),
});

const statusSchema = z.object({
  status: z.enum([
    "new",
    "in_review",
    "responded",
    "discovery_call",
    "approved",
    "declined",
    "contacted",
    "resolved",
    "archived",
  ]),
});

router.get("/", requireAuth, requirePermission("messages.view"), async (_req, res) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT code, type, name, email, phone, subject, message, meta, status, created_at AS createdAt FROM inquiries ORDER BY created_at DESC"
  );
  res.json(rows);
});

router.post("/", async (req, res) => {
  const parsed = createInquirySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }

  const code = `INQ-${Math.floor(100 + Math.random() * 900)}`;
  const d = parsed.data;
  await pool.query(
    `INSERT INTO inquiries (code, type, name, email, phone, subject, message, meta)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [code, d.type, d.name, d.email, d.phone, d.subject, d.message, d.meta ?? null]
  );

  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT code, type, name, email, phone, subject, message, meta, status, created_at AS createdAt FROM inquiries WHERE code = ? LIMIT 1",
    [code]
  );
  await recordActivity(
    req,
    "inquiry_submitted",
    `New ${d.type} inquiry from ${d.name} (${d.email})`
  );
  res.status(201).json(rows[0]);
});

router.patch("/:code", requireAuth, requirePermission("messages.update"), async (req, res) => {
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }

  await pool.query("UPDATE inquiries SET status = ? WHERE code = ?", [
    parsed.data.status,
    req.params.code,
  ]);
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT code, type, name, email, phone, subject, message, meta, status, created_at AS createdAt FROM inquiries WHERE code = ? LIMIT 1",
    [req.params.code]
  );
  if (rows[0]) {
    await recordActivity(
      req,
      "inquiry_updated",
      `Updated ${rows[0].type} inquiry ${req.params.code} status to '${parsed.data.status}'`
    );
  }
  res.json(rows[0] ?? null);
});

router.delete("/:code", requireAuth, requirePermission("messages.delete"), async (req, res) => {
  const [existing] = await pool.query<RowDataPacket[]>(
    "SELECT type, name FROM inquiries WHERE code = ? LIMIT 1",
    [req.params.code]
  );
  await pool.query("DELETE FROM inquiries WHERE code = ?", [req.params.code]);
  const item = existing[0];
  await recordActivity(
    req,
    "message_deleted",
    item
      ? `Deleted ${item.type} inquiry from '${item.name}'`
      : `Deleted inquiry ${req.params.code}`
  );
  res.json({ ok: true });
});

export default router;
