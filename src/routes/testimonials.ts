import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { z } from "zod";
import { pool } from "../config/database";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../utils/rbac";
import { recordActivity } from "../utils/activityLogger";

const router = Router();

const testimonialSchema = z.object({
  name: z.string().min(1),
  role: z.string().min(1),
  badge: z.string().optional().default("VERIFIED PARTNER"),
  location: z.string().optional().default("United Arab Emirates"),
  quote: z.string().min(1),
  rating: z.number().int().min(1).max(5).optional().default(5),
  avatar: z.string().optional().default("/images/default-avatar.jpg"),
  isPublished: z.boolean().optional().default(true),
});

interface TestimonialRow extends RowDataPacket {
  id: number;
  name: string;
  role: string;
  badge: string;
  location: string;
  quote: string;
  rating: number;
  avatar: string;
  is_published: number;
  created_at: Date | string;
}

const mapTestimonial = (r: TestimonialRow) => ({
  id: r.id,
  name: r.name,
  role: r.role,
  badge: r.badge,
  location: r.location,
  quote: r.quote,
  rating: r.rating,
  avatar: r.avatar,
  isPublished: Boolean(r.is_published),
  createdAt:
    r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
});

router.get("/", async (req, res) => {
  const showAll = req.query.all === "1";
  const [rows] = await pool.query<TestimonialRow[]>(
    `SELECT * FROM testimonials ${showAll ? "" : "WHERE is_published = TRUE"} ORDER BY id ASC`
  );
  res.json(rows.map(mapTestimonial));
});

router.post("/", requireAuth, requirePermission("pages.create"), async (req, res) => {
  const parsed = testimonialSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }
  const d = parsed.data;
  const [result] = await pool.query<ResultSetHeader>(
    `INSERT INTO testimonials (name, role, badge, location, quote, rating, avatar, is_published)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [d.name, d.role, d.badge, d.location, d.quote, d.rating, d.avatar, d.isPublished]
  );
  const [rows] = await pool.query<TestimonialRow[]>(
    "SELECT * FROM testimonials WHERE id = ? LIMIT 1",
    [result.insertId]
  );
  await recordActivity(req, "testimonial_created", `Added testimonial from '${d.name}'`);
  res.status(201).json(mapTestimonial(rows[0]!));
});

router.put("/:id", requireAuth, requirePermission("pages.update"), async (req, res) => {
  const parsed = testimonialSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed" });
    return;
  }
  const id = Number(req.params.id);
  const d = parsed.data;
  const fields: string[] = [];
  const values: unknown[] = [];

  if (d.name !== undefined) { fields.push("name = ?"); values.push(d.name); }
  if (d.role !== undefined) { fields.push("role = ?"); values.push(d.role); }
  if (d.badge !== undefined) { fields.push("badge = ?"); values.push(d.badge); }
  if (d.location !== undefined) { fields.push("location = ?"); values.push(d.location); }
  if (d.quote !== undefined) { fields.push("quote = ?"); values.push(d.quote); }
  if (d.rating !== undefined) { fields.push("rating = ?"); values.push(d.rating); }
  if (d.avatar !== undefined) { fields.push("avatar = ?"); values.push(d.avatar); }
  if (d.isPublished !== undefined) { fields.push("is_published = ?"); values.push(d.isPublished); }

  if (fields.length > 0) {
    values.push(id);
    await pool.query(`UPDATE testimonials SET ${fields.join(", ")} WHERE id = ?`, values);
  }
  const [rows] = await pool.query<TestimonialRow[]>(
    "SELECT * FROM testimonials WHERE id = ? LIMIT 1",
    [id]
  );
  if (!rows[0]) {
    res.status(404).json({ error: "Testimonial not found" });
    return;
  }
  await recordActivity(req, "testimonial_updated", `Updated testimonial #${id} (${rows[0].name})`);
  res.json(mapTestimonial(rows[0]));
});

router.delete("/:id", requireAuth, requirePermission("pages.delete"), async (req, res) => {
  const id = Number(req.params.id);
  await pool.query("DELETE FROM testimonials WHERE id = ?", [id]);
  await recordActivity(req, "testimonial_deleted", `Deleted testimonial #${id}`);
  res.json({ ok: true });
});

export default router;
