import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { pool } from "../config/database";
import { recordActivity } from "../utils/activityLogger";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../utils/rbac";

const router = Router();

const brandSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  filterGroups: z.array(z.string()).min(1),
  location: z.string().min(1),
  photo: z.string().min(1),
  logo: z.string().min(1),
  href: z.string().min(1),
  shortDescription: z.string().min(1),
  description: z.string().min(1),
  conceptProfile: z.any().optional(),
  pillars: z.any().optional(),
});

interface BrandRow extends RowDataPacket {
  id: number;
  slug: string;
  name: string;
  category: string;
  filter_groups: string | string[];
  location: string;
  photo: string;
  logo: string;
  href: string;
  short_description: string;
  description: string;
  concept_profile: unknown;
  pillars: unknown;
}

function parseJsonField<T>(val: unknown): T | undefined {
  if (val == null) return undefined;
  if (typeof val === "string") {
    try {
      return JSON.parse(val) as T;
    } catch {
      return undefined;
    }
  }
  return val as T;
}

function mapBrand(row: BrandRow) {
  return {
    slug: row.slug,
    name: row.name,
    category: row.category,
    filterGroups: parseJsonField<string[]>(row.filter_groups) ?? [],
    location: row.location,
    photo: row.photo,
    logo: row.logo,
    href: row.href,
    shortDescription: row.short_description,
    description: row.description,
    conceptProfile: parseJsonField(row.concept_profile),
    pillars: parseJsonField(row.pillars),
  };
}

router.get("/", async (_req, res) => {
  const [rows] = await pool.query<BrandRow[]>(
    "SELECT * FROM brands ORDER BY id ASC"
  );
  res.json(rows.map(mapBrand));
});

router.get("/:slug", async (req, res) => {
  const [rows] = await pool.query<BrandRow[]>(
    "SELECT * FROM brands WHERE slug = ? LIMIT 1",
    [req.params.slug]
  );
  if (!rows[0]) {
    res.status(404).json({ error: "Brand not found" });
    return;
  }
  res.json(mapBrand(rows[0]));
});



router.post("/", requireAuth, requirePermission("menu.create"), async (req, res) => {
  const parsed = brandSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }

  const d = parsed.data;
  try {
    await pool.query(
      `INSERT INTO brands (slug, name, category, filter_groups, location, photo, logo, href, short_description, description, concept_profile, pillars)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        d.slug,
        d.name,
        d.category,
        JSON.stringify(d.filterGroups),
        d.location,
        d.photo,
        d.logo,
        d.href,
        d.shortDescription,
        d.description,
        d.conceptProfile ? JSON.stringify(d.conceptProfile) : null,
        d.pillars ? JSON.stringify(d.pillars) : null,
      ]
    );
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "ER_DUP_ENTRY") {
      res.status(409).json({ error: "A brand with this slug already exists." });
      return;
    }
    if (code === "ER_DATA_TOO_LONG") {
      res.status(400).json({ error: "One of the brand fields or images is too large." });
      return;
    }
    throw err;
  }

  const [rows] = await pool.query<BrandRow[]>(
    "SELECT * FROM brands WHERE slug = ? LIMIT 1",
    [d.slug]
  );
  await recordActivity(req, "brand_created", `Created brand '${d.name}'`);
  res.status(201).json(mapBrand(rows[0]!));
});

router.put("/:slug", requireAuth, requirePermission("menu.update"), async (req, res) => {
  const parsed = brandSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }

  const [existingRows] = await pool.query<BrandRow[]>(
    "SELECT * FROM brands WHERE slug = ? LIMIT 1",
    [req.params.slug]
  );
  if (!existingRows[0]) {
    res.status(404).json({ error: "Brand not found" });
    return;
  }

  const d = parsed.data;
  const fields: string[] = [];
  const values: unknown[] = [];

  if (d.name !== undefined) { fields.push("name = ?"); values.push(d.name); }
  if (d.category !== undefined) { fields.push("category = ?"); values.push(d.category); }
  if (d.filterGroups !== undefined) { fields.push("filter_groups = ?"); values.push(JSON.stringify(d.filterGroups)); }
  if (d.location !== undefined) { fields.push("location = ?"); values.push(d.location); }
  if (d.photo !== undefined) { fields.push("photo = ?"); values.push(d.photo); }
  if (d.logo !== undefined) { fields.push("logo = ?"); values.push(d.logo); }
  if (d.href !== undefined) { fields.push("href = ?"); values.push(d.href); }
  if (d.shortDescription !== undefined) { fields.push("short_description = ?"); values.push(d.shortDescription); }
  if (d.description !== undefined) { fields.push("description = ?"); values.push(d.description); }
  if (d.conceptProfile !== undefined) { fields.push("concept_profile = ?"); values.push(JSON.stringify(d.conceptProfile)); }
  if (d.pillars !== undefined) { fields.push("pillars = ?"); values.push(JSON.stringify(d.pillars)); }

  if (fields.length > 0) {
    values.push(req.params.slug);
    await pool.query(
      `UPDATE brands SET ${fields.join(", ")} WHERE slug = ?`,
      values
    );
  }

  const [updatedRows] = await pool.query<BrandRow[]>(
    "SELECT * FROM brands WHERE slug = ? LIMIT 1",
    [req.params.slug]
  );
  await recordActivity(
    req,
    "brand_updated",
    `Updated brand '${updatedRows[0]!.name}' (${req.params.slug})`
  );
  res.json(mapBrand(updatedRows[0]!));
});

router.delete("/:slug", requireAuth, requirePermission("menu.delete"), async (req, res) => {
  await pool.query("DELETE FROM brands WHERE slug = ?", [req.params.slug]);
  await recordActivity(req, "brand_deleted", `Deleted brand '${req.params.slug}'`);
  res.json({ ok: true });
});

export default router;
