import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { pool } from "../config/database";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../utils/rbac";
import { recordActivity } from "../utils/activityLogger";

const router = Router();

const globalSeoSchema = z.object({
  siteName: z.string().min(1),
  baseUrl: z.string().min(1),
  defaultMetaTitle: z.string().min(1),
  defaultMetaDescription: z.string().min(1),
  defaultOgImage: z.string().optional().default("/images/hero-silk.jpg"),
  googleVerification: z.string().optional().default(""),
});

const entitySeoSchema = z.object({
  entityType: z.enum(["page", "brand"]),
  entityKey: z.string().min(1),
  metaTitle: z.string().optional().default(""),
  metaDescription: z.string().optional().default(""),
  canonicalUrl: z.string().optional().default(""),
  robotsIndex: z.boolean().optional().default(true),
  robotsFollow: z.boolean().optional().default(true),
  ogTitle: z.string().optional().default(""),
  ogDescription: z.string().optional().default(""),
  ogImage: z.string().optional().default(""),
  twitterTitle: z.string().optional().default(""),
  twitterDescription: z.string().optional().default(""),
  twitterImage: z.string().optional().default(""),
  schemaType: z.string().optional().default(""),
  customJsonLd: z.string().optional().default(""),
});

interface GlobalSeoRow extends RowDataPacket {
  site_name: string;
  base_url: string;
  default_meta_title: string;
  default_meta_description: string;
  default_og_image: string;
  google_verification: string;
}

interface EntitySeoRow extends RowDataPacket {
  id: number;
  entity_type: "page" | "brand";
  entity_key: string;
  meta_title: string;
  meta_description: string;
  canonical_url: string;
  robots_index: number;
  robots_follow: number;
  og_title: string;
  og_description: string;
  og_image: string;
  twitter_title: string;
  twitter_description: string;
  twitter_image: string;
  schema_type: string;
  custom_json_ld: string;
  updated_at: Date | string;
}

const mapGlobal = (r: GlobalSeoRow) => ({
  siteName: r.site_name,
  baseUrl: r.base_url,
  defaultMetaTitle: r.default_meta_title,
  defaultMetaDescription: r.default_meta_description,
  defaultOgImage: r.default_og_image,
  googleVerification: r.google_verification,
});

const mapEntity = (r: EntitySeoRow) => ({
  id: r.id,
  entityType: r.entity_type,
  entityKey: r.entity_key,
  metaTitle: r.meta_title,
  metaDescription: r.meta_description,
  canonicalUrl: r.canonical_url,
  robotsIndex: Boolean(r.robots_index),
  robotsFollow: Boolean(r.robots_follow),
  ogTitle: r.og_title,
  ogDescription: r.og_description,
  ogImage: r.og_image,
  twitterTitle: r.twitter_title,
  twitterDescription: r.twitter_description,
  twitterImage: r.twitter_image,
  schemaType: r.schema_type,
  customJsonLd: r.custom_json_ld,
  updatedAt:
    r.updated_at instanceof Date ? r.updated_at.toISOString() : String(r.updated_at),
});

router.get("/global", async (_req, res) => {
  const [rows] = await pool.query<GlobalSeoRow[]>(
    "SELECT * FROM seo_settings WHERE id = 1 LIMIT 1"
  );
  res.json(rows[0] ? mapGlobal(rows[0]) : null);
});

router.put("/global", requireAuth, requirePermission("seo.update"), async (req, res) => {
  const parsed = globalSeoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed" });
    return;
  }
  const d = parsed.data;
  await pool.query(
    `INSERT INTO seo_settings (id, site_name, base_url, default_meta_title, default_meta_description, default_og_image, google_verification)
     VALUES (1, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       site_name = VALUES(site_name),
       base_url = VALUES(base_url),
       default_meta_title = VALUES(default_meta_title),
       default_meta_description = VALUES(default_meta_description),
       default_og_image = VALUES(default_og_image),
       google_verification = VALUES(google_verification)`,
    [d.siteName, d.baseUrl, d.defaultMetaTitle, d.defaultMetaDescription, d.defaultOgImage, d.googleVerification]
  );
  await recordActivity(req, "seo_global_updated", "Updated global SEO settings");
  res.json(d);
});

router.get("/entities", requireAuth, requirePermission("seo.view"), async (_req, res) => {
  const [rows] = await pool.query<EntitySeoRow[]>(
    "SELECT * FROM seo_metadata ORDER BY entity_type ASC, entity_key ASC"
  );
  res.json(rows.map(mapEntity));
});

router.get("/entity", async (req, res) => {
  const type = req.query.type === "brand" ? "brand" : "page";
  const key = typeof req.query.key === "string" ? req.query.key : "";
  if (!key) {
    res.json(null);
    return;
  }
  const [rows] = await pool.query<EntitySeoRow[]>(
    "SELECT * FROM seo_metadata WHERE entity_type = ? AND entity_key = ? LIMIT 1",
    [type, key]
  );
  res.json(rows[0] ? mapEntity(rows[0]) : null);
});

router.put("/entity", requireAuth, requirePermission("seo.update"), async (req, res) => {
  const parsed = entitySeoSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed" });
    return;
  }
  const d = parsed.data;
  await pool.query(
    `INSERT INTO seo_metadata (
      entity_type, entity_key, meta_title, meta_description, canonical_url,
      robots_index, robots_follow, og_title, og_description, og_image,
      twitter_title, twitter_description, twitter_image, schema_type, custom_json_ld
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      meta_title = VALUES(meta_title),
      meta_description = VALUES(meta_description),
      canonical_url = VALUES(canonical_url),
      robots_index = VALUES(robots_index),
      robots_follow = VALUES(robots_follow),
      og_title = VALUES(og_title),
      og_description = VALUES(og_description),
      og_image = VALUES(og_image),
      twitter_title = VALUES(twitter_title),
      twitter_description = VALUES(twitter_description),
      twitter_image = VALUES(twitter_image),
      schema_type = VALUES(schema_type),
      custom_json_ld = VALUES(custom_json_ld)`,
    [
      d.entityType, d.entityKey, d.metaTitle, d.metaDescription, d.canonicalUrl,
      d.robotsIndex, d.robotsFollow, d.ogTitle, d.ogDescription, d.ogImage,
      d.twitterTitle, d.twitterDescription, d.twitterImage, d.schemaType, d.customJsonLd,
    ]
  );
  const [rows] = await pool.query<EntitySeoRow[]>(
    "SELECT * FROM seo_metadata WHERE entity_type = ? AND entity_key = ? LIMIT 1",
    [d.entityType, d.entityKey]
  );
  await recordActivity(req, "seo_entity_updated", `Updated SEO for ${d.entityType} '${d.entityKey}'`);
  res.json(mapEntity(rows[0]!));
});

export default router;
