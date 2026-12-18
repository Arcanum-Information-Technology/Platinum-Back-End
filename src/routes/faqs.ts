import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { z } from "zod";
import { pool } from "../config/database";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../utils/rbac";
import { recordActivity } from "../utils/activityLogger";

const router = Router();

const faqSchema = z.object({
  question: z.string().min(1),
  answer: z.string().min(1),
  category: z.string().optional().default("GENERAL"),
  sortOrder: z.number().int().min(1).optional().default(1),
  isPublished: z.boolean().optional().default(true),
});

interface FaqRow extends RowDataPacket {
  id: number;
  question: string;
  answer: string;
  category: string;
  sort_order: number;
  is_published: number;
  created_at: Date | string;
}

const mapFaq = (r: FaqRow) => ({
  id: r.id,
  question: r.question,
  answer: r.answer,
  category: r.category,
  sortOrder: r.sort_order,
  isPublished: Boolean(r.is_published),
  createdAt:
    r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
});

router.get("/", async (req, res) => {
  const showAll = req.query.all === "1";
  const [rows] = await pool.query<FaqRow[]>(
    `SELECT * FROM faqs ${showAll ? "" : "WHERE is_published = TRUE"} ORDER BY sort_order ASC, id ASC`
  );
  res.json(rows.map(mapFaq));
});

router.post("/", requireAuth, requirePermission("pages.create"), async (req, res) => {
  const parsed = faqSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed" });
    return;
  }
  const d = parsed.data;
  const [result] = await pool.query<ResultSetHeader>(
    `INSERT INTO faqs (question, answer, category, sort_order, is_published)
     VALUES (?, ?, ?, ?, ?)`,
    [d.question, d.answer, d.category.toUpperCase(), d.sortOrder, d.isPublished]
  );
  const [rows] = await pool.query<FaqRow[]>(
    "SELECT * FROM faqs WHERE id = ? LIMIT 1",
    [result.insertId]
  );
  await recordActivity(req, "faq_created", `Added FAQ '${d.question}'`);
  res.status(201).json(mapFaq(rows[0]!));
});

router.put("/:id", requireAuth, requirePermission("pages.update"), async (req, res) => {
  const parsed = faqSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed" });
    return;
  }
  const id = Number(req.params.id);
  const d = parsed.data;
  const fields: string[] = [];
  const values: unknown[] = [];

  if (d.question !== undefined) { fields.push("question = ?"); values.push(d.question); }
  if (d.answer !== undefined) { fields.push("answer = ?"); values.push(d.answer); }
  if (d.category !== undefined) { fields.push("category = ?"); values.push(d.category.toUpperCase()); }
  if (d.sortOrder !== undefined) { fields.push("sort_order = ?"); values.push(d.sortOrder); }
  if (d.isPublished !== undefined) { fields.push("is_published = ?"); values.push(d.isPublished); }

  if (fields.length > 0) {
    values.push(id);
    await pool.query(`UPDATE faqs SET ${fields.join(", ")} WHERE id = ?`, values);
  }
  const [rows] = await pool.query<FaqRow[]>(
    "SELECT * FROM faqs WHERE id = ? LIMIT 1",
    [id]
  );
  if (!rows[0]) {
    res.status(404).json({ error: "FAQ not found" });
    return;
  }
  await recordActivity(req, "faq_updated", `Updated FAQ #${id}`);
  res.json(mapFaq(rows[0]));
});

router.delete("/:id", requireAuth, requirePermission("pages.delete"), async (req, res) => {
  const id = Number(req.params.id);
  await pool.query("DELETE FROM faqs WHERE id = ?", [id]);
  await recordActivity(req, "faq_deleted", `Deleted FAQ #${id}`);
  res.json({ ok: true });
});

export default router;
