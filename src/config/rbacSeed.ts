import type { RowDataPacket } from "mysql2";
import { pool } from "./database";

export const DEFAULT_ROLES = [
  { name: "Super Admin", description: "Full system access; bypasses ordinary permission checks." },
  { name: "Admin", description: "General administration across pages, brands, media, SEO, settings, and messages." },
  { name: "Content Manager", description: "Create, edit, and publish CMS pages, media, and view messages." },
  { name: "Menu Manager", description: "Manage portfolio brands, menu items, categories, and media." },
  { name: "SEO Manager", description: "Manage global and entity SEO settings and view pages/brands." },
];

export const DEFAULT_PERMISSIONS = [
  { name: "users.view", description: "View staff accounts and roles" },
  { name: "users.create", description: "Create new staff accounts" },
  { name: "users.update", description: "Edit staff accounts, roles, and suspension" },
  { name: "users.delete", description: "Delete staff accounts" },
  { name: "pages.view", description: "View CMS pages" },
  { name: "pages.create", description: "Create CMS pages" },
  { name: "pages.update", description: "Edit CMS pages" },
  { name: "pages.delete", description: "Delete CMS pages" },
  { name: "pages.publish", description: "Publish or unpublish CMS pages" },
  { name: "menu.view", description: "View brands and menu items" },
  { name: "menu.create", description: "Create brands and menu items" },
  { name: "menu.update", description: "Edit brands and menu items" },
  { name: "menu.delete", description: "Delete brands and menu items" },
  { name: "categories.view", description: "View categories" },
  { name: "categories.create", description: "Create categories" },
  { name: "categories.update", description: "Edit categories" },
  { name: "categories.delete", description: "Delete categories" },
  { name: "media.view", description: "View media library" },
  { name: "media.upload", description: "Upload media files" },
  { name: "media.delete", description: "Delete media files" },
  { name: "seo.view", description: "View SEO settings" },
  { name: "seo.update", description: "Update SEO settings" },
  { name: "settings.view", description: "View system settings" },
  { name: "settings.update", description: "Update system settings" },
  { name: "messages.view", description: "View bookings and inquiries" },
  { name: "messages.update", description: "Update booking and inquiry statuses" },
  { name: "messages.delete", description: "Delete bookings and inquiries" },
];

const ROLE_PERM_MAP: Record<string, string[]> = {
  "Super Admin": DEFAULT_PERMISSIONS.map((p) => p.name),
  Admin: [
    "pages.view", "pages.create", "pages.update", "pages.delete", "pages.publish",
    "menu.view", "menu.create", "menu.update", "menu.delete",
    "categories.view", "categories.create", "categories.update", "categories.delete",
    "media.view", "media.upload", "media.delete",
    "seo.view", "seo.update", "settings.view", "settings.update",
    "messages.view", "messages.update", "messages.delete",
  ],
  "Content Manager": [
    "pages.view", "pages.create", "pages.update", "pages.publish",
    "media.view", "media.upload", "messages.view",
  ],
  "Menu Manager": [
    "menu.view", "menu.create", "menu.update", "menu.delete",
    "categories.view", "categories.create", "categories.update", "categories.delete",
    "media.view", "media.upload",
  ],
  "SEO Manager": ["seo.view", "seo.update", "pages.view", "menu.view"],
};

export async function initRbacTables(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS roles (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(80) NOT NULL UNIQUE,
      description VARCHAR(255) NOT NULL DEFAULT '',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS permissions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      description VARCHAR(255) NOT NULL DEFAULT '',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS user_roles (
      user_id INT NOT NULL,
      role_id INT NOT NULL,
      PRIMARY KEY (user_id, role_id),
      CONSTRAINT fk_ur_user FOREIGN KEY (user_id) REFERENCES admin_users(id) ON DELETE CASCADE,
      CONSTRAINT fk_ur_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS role_permissions (
      role_id INT NOT NULL,
      permission_id INT NOT NULL,
      PRIMARY KEY (role_id, permission_id),
      CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
      CONSTRAINT fk_rp_perm FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
    )
  `);
}

export async function seedRbac(): Promise<void> {
  for (const r of DEFAULT_ROLES) {
    await pool.query(
      "INSERT IGNORE INTO roles (name, description) VALUES (?, ?)",
      [r.name, r.description]
    );
  }
  for (const p of DEFAULT_PERMISSIONS) {
    await pool.query(
      "INSERT IGNORE INTO permissions (name, description) VALUES (?, ?)",
      [p.name, p.description]
    );
  }

  const [roleRows] = await pool.query<RowDataPacket[]>("SELECT id, name FROM roles");
  const [permRows] = await pool.query<RowDataPacket[]>("SELECT id, name FROM permissions");
  const roleIdByName = new Map(roleRows.map((r) => [String(r.name), Number(r.id)]));
  const permIdByName = new Map(permRows.map((p) => [String(p.name), Number(p.id)]));

  for (const [roleName, perms] of Object.entries(ROLE_PERM_MAP)) {
    const roleId = roleIdByName.get(roleName);
    if (!roleId) continue;
    for (const pName of perms) {
      const permId = permIdByName.get(pName);
      if (permId) {
        await pool.query(
          "INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)",
          [roleId, permId]
        );
      }
    }
  }

  // Ensure existing SUPER_ADMIN users have the Super Admin relational role
  const superRoleId = roleIdByName.get("Super Admin");
  if (superRoleId) {
    const [admins] = await pool.query<RowDataPacket[]>(
      "SELECT id FROM admin_users WHERE role IN ('SUPER_ADMIN', 'Super Admin')"
    );
    for (const u of admins) {
      await pool.query(
        "INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)",
        [u.id, superRoleId]
      );
    }
  }
}
