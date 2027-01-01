import { Router } from "express";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { z } from "zod";
import { pool } from "../config/database";
import { recordActivity } from "../utils/activityLogger";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../utils/rbac";


const router = Router();

const pageSchema = z.object({
  title: z.string().min(1),
  slug: z.string().min(1),
  template: z.string().min(1).default("Landing"),
  sectionsCount: z.number().int().min(0).default(1),
  sections: z.any().optional(),
  status: z.enum(["published", "draft"]).default("published"),
  isSystem: z.boolean().optional().default(false),
});

interface PageRow extends RowDataPacket {
  id: number;
  title: string;
  slug: string;
  template: string;
  sections_count: number;
  sections: unknown;
  status: "published" | "draft";
  is_system: number;
  updated_at: Date;
}

function parseSections(val: unknown) {
  if (val == null) return undefined;
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return undefined;
    }
  }
  return val;
}

function mapPage(row: PageRow) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    template: row.template,
    sectionsCount: row.sections_count,
    sections: parseSections(row.sections),
    status: row.status,
    isSystem: Boolean(row.is_system),
    updatedAt: row.updated_at,
  };
}

router.get("/", requireAuth, requirePermission("pages.view"), async (_req, res) => {
  const [rows] = await pool.query<PageRow[]>(
    "SELECT id, title, slug, template, sections_count, sections, status, is_system, updated_at FROM cms_pages ORDER BY id ASC"
  );
  res.json(rows.map(mapPage));
});

router.get("/public", async (_req, res) => {
  const [rows] = await pool.query<PageRow[]>(
    "SELECT title, slug, is_system, sections, updated_at FROM cms_pages WHERE status = 'published' ORDER BY id ASC"
  );
  res.json(
    rows.map((r) => {
      const sec = parseSections(r.sections) as { showInNav?: boolean } | undefined;
      return {
        title: r.title,
        slug: r.slug,
        isSystem: Boolean(r.is_system),
        showInNav: sec?.showInNav !== false,
        updatedAt:
          r.updated_at instanceof Date
            ? r.updated_at.toISOString()
            : String(r.updated_at),
      };
    })
  );
});

router.get("/by-slug", async (req, res) => {
  const slug = String(req.query.slug || "/");
  const [rows] = await pool.query<PageRow[]>(
    "SELECT id, title, slug, template, sections_count, sections, status, is_system, updated_at FROM cms_pages WHERE slug = ? LIMIT 1",
    [slug]
  );
  if (!rows[0]) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  await recordActivity(req, "page_updated", `Updated CMS page '${rows[0].title}' (${rows[0].slug})`);
  res.json(mapPage(rows[0]));
});

router.post("/", requireAuth, requirePermission("pages.create"), async (req, res) => {
  const parsed = pageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }

  const d = parsed.data;
  const normalizedSlug = d.slug.startsWith("/") ? d.slug : `/${d.slug}`;

  const [result] = await pool.query<ResultSetHeader>(
    `INSERT INTO cms_pages (title, slug, template, sections_count, sections, status, is_system)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      d.title,
      normalizedSlug,
      d.template,
      d.sectionsCount,
      d.sections ? JSON.stringify(d.sections) : null,
      d.status,
      d.isSystem,
    ]
  );

  const [rows] = await pool.query<PageRow[]>(
    "SELECT id, title, slug, template, sections_count, sections, status, is_system, updated_at FROM cms_pages WHERE id = ? LIMIT 1",
    [result.insertId]
  );
  await recordActivity(req, "page_created", `Created CMS page '${d.title}' (${normalizedSlug})`);
  res.status(201).json(mapPage(rows[0]!));
});

router.put("/:id", requireAuth, requirePermission("pages.update"), async (req, res) => {
  const parsed = pageSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }

  const id = Number(req.params.id);
  const d = parsed.data;

  const [existingRows] = await pool.query<PageRow[]>(
    "SELECT is_system FROM cms_pages WHERE id = ? LIMIT 1",
    [id]
  );
  if (!existingRows[0]) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  if (existingRows[0].is_system && d.status === "draft") {
    res.status(400).json({ error: "Default system pages must remain published" });
    return;
  }

  const fields: string[] = [];
  const values: unknown[] = [];

  if (d.title !== undefined) { fields.push("title = ?"); values.push(d.title); }
  if (d.slug !== undefined) {
    const normalizedSlug = d.slug.startsWith("/") ? d.slug : `/${d.slug}`;
    fields.push("slug = ?");
    values.push(normalizedSlug);
  }
  if (d.template !== undefined) { fields.push("template = ?"); values.push(d.template); }
  if (d.sectionsCount !== undefined) { fields.push("sections_count = ?"); values.push(d.sectionsCount); }
  if (d.sections !== undefined) { fields.push("sections = ?"); values.push(JSON.stringify(d.sections)); }
  if (d.status !== undefined) { fields.push("status = ?"); values.push(d.status); }

  if (fields.length > 0) {
    values.push(id);
    await pool.query(`UPDATE cms_pages SET ${fields.join(", ")} WHERE id = ?`, values);
  }

  const [rows] = await pool.query<PageRow[]>(
    "SELECT id, title, slug, template, sections_count, sections, status, is_system, updated_at FROM cms_pages WHERE id = ? LIMIT 1",
    [id]
  );
  if (!rows[0]) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  await recordActivity(req, "page_updated", `Updated CMS page '${rows[0].title}' (${rows[0].slug})`);
  res.json(mapPage(rows[0]));
});

router.delete("/:id", requireAuth, requirePermission("pages.delete"), async (req, res) => {
  const id = Number(req.params.id);
  const [rows] = await pool.query<PageRow[]>(
    "SELECT is_system FROM cms_pages WHERE id = ? LIMIT 1",
    [id]
  );
  if (!rows[0]) {
    res.status(404).json({ error: "Page not found" });
    return;
  }
  if (rows[0].is_system) {
    res.status(400).json({ error: "System pages cannot be deleted" });
    return;
  }

  await pool.query("DELETE FROM cms_pages WHERE id = ?", [id]);
  res.json({ ok: true });
});

export default router;
