import bcrypt from "bcryptjs";
import type { RowDataPacket } from "mysql2";
import { pool } from "./database";

const DEFAULT_BRANDS = [
  {
    slug: "shakespeare",
    name: "Shakespeare",
    category: "Café • Restaurant & Patisserie",
    filterGroups: ["Cafés", "Casual Dining"],
    location: "Bawabat Al Sharq Mall • UAE",
    photo: "/images/brand-shakespeare.jpg",
    logo: "/images/brand-shakespeare-logo.jpg",
    href: "https://shakespeare.ae/",
    shortDescription:
      "Victorian-inspired elegance serving artisanal patisserie, gourmet all-day dining, and signature hospitality.",
    description:
      "Shakespeare blends timeless Victorian charm with contemporary culinary craftsmanship across the UAE.",
  },
  {
    slug: "otantik",
    name: "Otantik Café & Restaurant",
    category: "Middle Eastern Grills & Shisha Lounge",
    filterGroups: ["Fine Dining", "International Cuisine"],
    location: "Prime Waterfront Promenade • UAE",
    photo: "/images/brand-otantik.jpg",
    logo: "/images/brand-otantik-logo.jpg",
    href: "https://otantik.ae/",
    shortDescription:
      "Authentic Levantine and Mediterranean culinary heritage presented in an upscale, warm setting.",
    description:
      "Otantik celebrates rich Mediterranean and Levantine flavors crafted from traditional recipes with modern elegance.",
  },
  {
    slug: "chinese-connection",
    name: "Chinese Connection",
    category: "Contemporary Pan-Asian & Dim Sum",
    filterGroups: ["Casual Dining", "International Cuisine"],
    location: "Metropolitan Mall • UAE",
    photo: "/images/brand-chinese.jpg",
    logo: "/images/brand-chinese-logo.jpg",
    href: "https://chineseconnection.ae/",
    shortDescription:
      "Vibrant wok-fired classics and contemporary Asian flavors crafted for modern urban dining.",
    description:
      "Chinese Connection delivers bold, authentic Asian dishes with consistent quality and welcoming hospitality.",
  },
  {
    slug: "gibran",
    name: "Gibran & Co",
    category: "Artisanal Lebanese",
    filterGroups: ["Fine Dining", "International Cuisine"],
    location: "Coastal Dining District • UAE",
    photo: "/images/brand-gibran.jpg",
    logo: "/images/brand-gibran-logo.jpg",
    href: "https://gibranandco.ae/",
    shortDescription:
      "A contemporary culinary house rooted in Lebanese traditions, fresh coastal ingredients, and refined table craft.",
    description:
      "A contemporary culinary house rooted in Lebanese traditions, fresh coastal ingredients, and refined table craft.",
  },
  {
    slug: "istanbul-tantouni",
    name: "Istanbul Tantouni",
    category: "Authentic Turkish",
    filterGroups: ["Casual Dining", "International Cuisine"],
    location: "Abu Dhabi • UAE",
    photo: "/images/brand-istanbul-food.jpg",
    logo: "/images/brand-istanbul-v2.jpg",
    href: "https://www.instagram.com/istanbul_tantouni?hvrq=Mmg4aTFhY29qM3Fr&utm_source=qr",
    shortDescription:
      "Rich Turkish culinary heritage — freshly seared tantouni wraps bursting with authentic spiced flavor.",
    description:
      "Experience the rich heritage of Turkish cooking — freshly seared tantouni wraps bursting with spiced flavor.",
  },
  {
    slug: "shawarma-king",
    name: "Shawarma King",
    category: "Gourmet Street Craft",
    filterGroups: ["Casual Dining"],
    location: "Abu Dhabi • UAE",
    photo: "/images/brand-shawarma-food.jpg",
    logo: "/images/brand-shawarma.jpg",
    href: "https://www.instagram.com/shawarma_king_uae?lqvp=MWYwNXNuM2gxOWgyMg%3D%3D&utm_source=qr",
    shortDescription:
      "Fresh, authentic shawarma crafted with marinated meats, house-made garlic sauces, and consistent quality.",
    description:
      "Preparing fresh, authentic shawarma crafted with marinated meats, house-made garlic sauces, and consistent quality.",
  },
  {
    slug: "bogo",
    name: "BOGO",
    category: "Signature Smash Burgers",
    filterGroups: ["Casual Dining"],
    location: "Abu Dhabi • UAE",
    photo: "/images/brand-bogo-food.jpg",
    logo: "/images/brand-bogo.jpg",
    href: "https://www.instagram.com/bogo_uae?knvt=MWc4dzFqbmEwNG45Mw%3D%3D&utm_source=qr",
    shortDescription:
      "Abu Dhabi-born comfort favorites — fresh, generous smash burgers paired with unbeatable buy-one-get-one value.",
    description:
      "An Abu Dhabi-born brand bringing everyday comfort favorites to the table — fresh, generous smash burgers paired with unbeatable buy-one-get-one value.",
  },
];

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
      photo VARCHAR(255) NOT NULL,
      logo VARCHAR(255) NOT NULL,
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
      role VARCHAR(64) NOT NULL DEFAULT 'EDITOR',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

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

  // Seed default corporate profile if empty
  await pool.query(
    `INSERT IGNORE INTO corporate_profiles (
      id, is_live_accepting_bookings, telephone, concierge_email,
      street_address, city, state_region, postal_code, country,
      latitude, longitude, price_range, cuisine_type, tagline
    ) VALUES (1, TRUE, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      "+971 4 360 8888",
      "info@platinumhospitality.ae",
      "Level 14, Boulevard Plaza, Downtown Dubai",
      "Dubai",
      "Dubai",
      "00000",
      "United Arab Emirates",
      "25.1972",
      "55.2744",
      "$$$",
      "Modern European & Artisanal Fusion",
      "Platinum Hospitality Management is a UAE-based food and beverage management company dedicated to creating, operating, and elevating exceptional dining concepts.",
    ]
  );

  // Ensure bookings.status & inquiries.status ENUMs support all stages
  await pool.query(`
    ALTER TABLE bookings
    MODIFY COLUMN status ENUM('pending', 'contacted', 'confirmed', 'completed', 'cancelled') NOT NULL DEFAULT 'pending'
  `).catch(() => {});

  await pool.query(`
    ALTER TABLE inquiries
    MODIFY COLUMN status ENUM('new', 'in_review', 'responded', 'discovery_call', 'approved', 'declined', 'contacted', 'resolved', 'archived') NOT NULL DEFAULT 'new'
  `).catch(() => {});

  // Ensure all default brands exist with valid photo/logo paths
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

  // Seed default admin user if empty
  const [userRows] = await pool.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS count FROM admin_users"
  );
  if ((userRows[0]?.count ?? 0) === 0) {
    const hash = await bcrypt.hash("Admin@12345", 10);
    await pool.query(
      "INSERT INTO admin_users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
      ["Administrator", "admin@platinumhospitality.ae", hash, "SUPER_ADMIN"]
    );
  }

  // Ensure all default CMS pages exist (including all brand pages)
  const defaultPages = [
    { title: "Home", slug: "/", template: "Home", sectionsCount: 10, status: "published", isSystem: true },
    { title: "About Us", slug: "/about-us", template: "About", sectionsCount: 8, status: "published", isSystem: true },
    { title: "Brands", slug: "/brands", template: "Brands", sectionsCount: 4, status: "published", isSystem: true },
    { title: "Catering", slug: "/catering", template: "Catering", sectionsCount: 3, status: "published", isSystem: true },
    { title: "Franchise", slug: "/franchise", template: "Franchise", sectionsCount: 3, status: "published", isSystem: true },
    { title: "Contact Us", slug: "/contact-us", template: "Contact", sectionsCount: 3, status: "published", isSystem: true },
    { title: "Shakespeare", slug: "/brands/shakespeare", template: "Brand", sectionsCount: 6, status: "published", isSystem: false },
    { title: "Otantik Café & Restaurant", slug: "/brands/otantik", template: "Brand", sectionsCount: 6, status: "published", isSystem: false },
    { title: "Chinese Connection", slug: "/brands/chinese-connection", template: "Brand", sectionsCount: 6, status: "published", isSystem: false },
    { title: "Gibran & Co", slug: "/brands/gibran", template: "Brand", sectionsCount: 6, status: "published", isSystem: false },
    { title: "Istanbul Tantouni", slug: "/brands/istanbul-tantouni", template: "Brand", sectionsCount: 6, status: "published", isSystem: false },
    { title: "Shawarma King", slug: "/brands/shawarma-king", template: "Brand", sectionsCount: 6, status: "published", isSystem: false },
    { title: "BOGO", slug: "/brands/bogo", template: "Brand", sectionsCount: 6, status: "published", isSystem: false },
  ];
  for (const p of defaultPages) {
    await pool.query(
      `INSERT IGNORE INTO cms_pages (title, slug, template, sections_count, status, is_system)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [p.title, p.slug, p.template, p.sectionsCount, p.status, p.isSystem]
    );
  }
}
