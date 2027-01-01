import { pool } from "./database";
import { seedDatabase } from "./seedDb";
import { initRbacTables } from "./rbacSeed";

export async function initializeDatabase(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS corporate_profiles (
      id INT PRIMARY KEY DEFAULT 1,
      is_live_accepting_bookings BOOLEAN NOT NULL DEFAULT TRUE,
      telephone VARCHAR(64) NOT NULL,
      concierge_email VARCHAR(191) NOT NULL,
      street_address VARCHAR(255) NOT NULL,
      city VARCHAR(100) NOT NULL,
      state_region VARCHAR(100) NOT NULL,
      postal_code VARCHAR(32) NOT NULL,
      country VARCHAR(100) NOT NULL,
      latitude VARCHAR(64) NOT NULL,
      longitude VARCHAR(64) NOT NULL,
      price_range VARCHAR(32) NOT NULL,
      cuisine_type VARCHAR(191) NOT NULL,
      tagline TEXT NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS brands (
      id INT AUTO_INCREMENT PRIMARY KEY,
      slug VARCHAR(120) NOT NULL UNIQUE,
      name VARCHAR(191) NOT NULL,
      category VARCHAR(191) NOT NULL,
      filter_groups JSON NOT NULL,
      location VARCHAR(191) NOT NULL,
      photo LONGTEXT NOT NULL,
      logo LONGTEXT NOT NULL,
      href VARCHAR(255) NOT NULL,
      short_description TEXT NOT NULL,
      description TEXT NOT NULL,
      concept_profile JSON NULL,
      pillars JSON NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS bookings (
      id INT AUTO_INCREMENT PRIMARY KEY,
      code VARCHAR(32) NOT NULL UNIQUE,
      guest_name VARCHAR(191) NOT NULL,
      guest_email VARCHAR(191) NOT NULL,
      guest_phone VARCHAR(64) NOT NULL,
      brand_id INT NOT NULL,
      booking_date VARCHAR(32) NOT NULL,
      booking_time VARCHAR(32) NOT NULL,
      party_size INT NOT NULL,
      status ENUM('pending', 'contacted', 'confirmed', 'completed', 'cancelled') NOT NULL DEFAULT 'pending',
      special_request TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_bookings_brand FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE CASCADE
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS inquiries (
      id INT AUTO_INCREMENT PRIMARY KEY,
      code VARCHAR(32) NOT NULL UNIQUE,
      type ENUM('franchise', 'catering', 'contact') NOT NULL,
      name VARCHAR(191) NOT NULL,
      email VARCHAR(191) NOT NULL,
      phone VARCHAR(64) NOT NULL,
      subject VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      meta VARCHAR(255) NULL,
      status ENUM('new', 'in_review', 'responded', 'discovery_call', 'approved', 'declined', 'contacted', 'resolved', 'archived') NOT NULL DEFAULT 'new',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(191) NOT NULL,
      email VARCHAR(191) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role VARCHAR(64) NOT NULL DEFAULT 'Content Manager',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`ALTER TABLE admin_users ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE`).catch(() => { });
  await pool.query(`ALTER TABLE admin_users ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`).catch(() => { });
  await initRbacTables();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS cms_pages (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(191) NOT NULL,
      slug VARCHAR(191) NOT NULL UNIQUE,
      template VARCHAR(64) NOT NULL DEFAULT 'Landing',
      sections_count INT NOT NULL DEFAULT 1,
      sections JSON NULL,
      status ENUM('published', 'draft') NOT NULL DEFAULT 'published',
      is_system BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS activity_logs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      actor_name VARCHAR(191) NOT NULL,
      actor_email VARCHAR(191) NULL,
      action VARCHAR(80) NOT NULL,
      description TEXT NOT NULL,
      ip_address VARCHAR(64) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS testimonials (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(191) NOT NULL,
      role VARCHAR(191) NOT NULL,
      badge VARCHAR(120) NOT NULL DEFAULT 'VERIFIED PARTNER',
      location VARCHAR(191) NOT NULL DEFAULT 'United Arab Emirates',
      quote TEXT NOT NULL,
      rating INT NOT NULL DEFAULT 5,
      avatar VARCHAR(255) NOT NULL DEFAULT '/images/default-avatar.jpg',
      is_published BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS faqs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      question VARCHAR(255) NOT NULL,
      answer TEXT NOT NULL,
      category VARCHAR(80) NOT NULL DEFAULT 'GENERAL',
      sort_order INT NOT NULL DEFAULT 1,
      is_published BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS seo_settings (
      id INT PRIMARY KEY DEFAULT 1,
      site_name VARCHAR(191) NOT NULL,
      base_url VARCHAR(255) NOT NULL,
      default_meta_title VARCHAR(255) NOT NULL,
      default_meta_description TEXT NOT NULL,
      default_og_image VARCHAR(255) NOT NULL,
      google_verification VARCHAR(191) NOT NULL DEFAULT '',
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS seo_metadata (
      id INT AUTO_INCREMENT PRIMARY KEY,
      entity_type ENUM('page', 'brand') NOT NULL,
      entity_key VARCHAR(191) NOT NULL,
      meta_title VARCHAR(255) NOT NULL DEFAULT '',
      meta_description TEXT NOT NULL,
      canonical_url VARCHAR(255) NOT NULL DEFAULT '',
      robots_index BOOLEAN NOT NULL DEFAULT TRUE,
      robots_follow BOOLEAN NOT NULL DEFAULT TRUE,
      og_title VARCHAR(255) NOT NULL DEFAULT '',
      og_description TEXT NOT NULL,
      og_image VARCHAR(255) NOT NULL DEFAULT '',
      twitter_title VARCHAR(255) NOT NULL DEFAULT '',
      twitter_description TEXT NOT NULL,
      twitter_image VARCHAR(255) NOT NULL DEFAULT '',
      schema_type VARCHAR(80) NOT NULL DEFAULT '',
      custom_json_ld TEXT NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_seo_entity (entity_type, entity_key)
    )
  `);

  await pool.query(`
    ALTER TABLE bookings
    MODIFY COLUMN status ENUM('pending', 'contacted', 'confirmed', 'completed', 'cancelled') NOT NULL DEFAULT 'pending'
  `).catch(() => { });

  await pool.query(`
    ALTER TABLE inquiries
    MODIFY COLUMN status ENUM('new', 'in_review', 'responded', 'discovery_call', 'approved', 'declined', 'contacted', 'resolved', 'archived') NOT NULL DEFAULT 'new'
  `).catch(() => { });

  await pool.query(`
    ALTER TABLE brands
    MODIFY COLUMN photo LONGTEXT NOT NULL,
    MODIFY COLUMN logo LONGTEXT NOT NULL
  `).catch(() => { });

  await seedDatabase();
}
