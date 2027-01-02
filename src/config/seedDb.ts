import bcrypt from "bcryptjs";
import type { RowDataPacket } from "mysql2";
import { pool } from "./database";
import { seedRbac } from "./rbacSeed";
import {
  DEFAULT_BRANDS,
  DEFAULT_CMS_PAGES,
  DEFAULT_CATERING_FAQS,
  DEFAULT_FAQS,
  DEFAULT_TESTIMONIALS,
} from "./seedData";

export async function seedDatabase(): Promise<void> {
  await pool.query(
    `INSERT IGNORE INTO corporate_profiles (
      id, is_live_accepting_bookings, telephone, concierge_email,
      street_address, city, state_region, postal_code, country,
      latitude, longitude, price_range, cuisine_type, tagline
    ) VALUES (1, TRUE, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      "02-555-6900",
      "info@platinumhospitality.ae",
      "Abu Dhabi",
      "Abu Dhabi",
      "Abu Dhabi",
      "00000",
      "United Arab Emirates",
      "24.4539",
      "54.3773",
      "$$$",
      "Modern European & Artisanal Fusion",
      "Platinum Hospitality Management is a UAE-based food and beverage management company dedicated to creating, operating, and elevating exceptional dining concepts.",
    ]
  );

  await pool.query(
    `UPDATE corporate_profiles
     SET telephone = '02-555-6900',
         street_address = 'Abu Dhabi',
         city = 'Abu Dhabi',
         state_region = 'Abu Dhabi'
     WHERE id = 1 AND telephone = '+971 4 360 8888'`
  );

  await pool.query(
    "UPDATE cms_pages SET status = 'published' WHERE is_system = TRUE AND status <> 'published'"
  );

  for (const b of DEFAULT_BRANDS) {
    await pool.query(
      `INSERT INTO brands (slug, name, category, filter_groups, location, photo, logo, href, short_description, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         photo = IF(photo LIKE '%-card.jpg', VALUES(photo), photo),
         logo = IF(logo LIKE '%-logo.png', VALUES(logo), logo)`,
      [
        b.slug,
        b.name,
        b.category,
        JSON.stringify(b.filterGroups),
        b.location,
        b.photo,
        b.logo,
        b.href,
        b.shortDescription,
        b.description,
      ]
    );
  }

  const [userRows] = await pool.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS count FROM admin_users"
  );
  if ((userRows[0]?.count ?? 0) === 0) {
    const hash = await bcrypt.hash("Admin@12345", 10);
    await pool.query(
      "INSERT INTO admin_users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, TRUE)",
      ["Administrator", "admin@platinumhospitality.ae", hash, "Super Admin"]
    );
  }
  await seedRbac();

  for (const p of DEFAULT_CMS_PAGES) {
    await pool.query(
      `INSERT IGNORE INTO cms_pages (title, slug, template, sections_count, status, is_system)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [p.title, p.slug, p.template, p.sectionsCount, p.status, p.isSystem]
    );
  }

  const [testRows] = await pool.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS count FROM testimonials"
  );
  if ((testRows[0]?.count ?? 0) === 0) {
    for (const t of DEFAULT_TESTIMONIALS) {
      await pool.query(
        `INSERT INTO testimonials (name, role, badge, location, quote, rating, avatar)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [t.name, t.role, t.badge, t.location, t.quote, t.rating, t.avatar]
      );
    }
  }

  // Replace legacy 3-row default FAQs with the 5 catering FAQs if still untouched
  await pool.query(
    `DELETE FROM faqs WHERE question IN (
      'What concepts are under Platinum Hospitality Management?',
      'How can I apply for a restaurant franchise with Platinum Hospitality?',
      'Does Platinum Hospitality Management provide bespoke consulting for third-party venues?'
    )`
  );

  const [faqRows] = await pool.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS count FROM faqs"
  );
  if ((faqRows[0]?.count ?? 0) === 0) {
    for (const f of DEFAULT_FAQS) {
      await pool.query(
        `INSERT INTO faqs (question, answer, category, sort_order)
         VALUES (?, ?, ?, ?)`,
        [f.question, f.answer, f.category, f.sortOrder]
      );
    }
  }

  const [cateringFaqRows] = await pool.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS count FROM faqs WHERE category = 'CATERING'"
  );
  if ((cateringFaqRows[0]?.count ?? 0) === 0) {
    for (const f of DEFAULT_CATERING_FAQS) {
      await pool.query(
        `INSERT INTO faqs (question, answer, category, sort_order)
         VALUES (?, ?, ?, ?)`,
        [f.question, f.answer, f.category, f.sortOrder]
      );
    }
  }

  await pool.query(
    `INSERT IGNORE INTO seo_settings (
      id, site_name, base_url, default_meta_title,
      default_meta_description, default_og_image, google_verification
    ) VALUES (1, ?, ?, ?, ?, ?, ?)`,
    [
      "Platinum Hospitality Management",
      "https://platinumhospitality.ae",
      "Platinum Hospitality Management | UAE Culinary & Dining Portfolio",
      "UAE-based food and beverage management company creating, operating, and elevating exceptional dining concepts including Shakespeare, Otantik, and Chinese Connection.",
      "/images/hero-silk.jpg",
      "",
    ]
  );
}
