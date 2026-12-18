import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { pool } from "../config/database";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../utils/rbac";
import { recordActivity } from "../utils/activityLogger";

const router = Router();

const corporateSchema = z.object({
  isLiveAcceptingBookings: z.boolean().optional(),
  telephone: z.string().min(1),
  conciergeEmail: z.string().email(),
  streetAddress: z.string().min(1),
  city: z.string().min(1),
  stateRegion: z.string().min(1),
  postalCode: z.string().min(1),
  country: z.string().min(1),
  latitude: z.string().min(1),
  longitude: z.string().min(1),
  priceRange: z.string().min(1),
  cuisineType: z.string().min(1),
  tagline: z.string().min(1),
});

interface CorporateRow extends RowDataPacket {
  id: number;
  is_live_accepting_bookings: number;
  telephone: string;
  concierge_email: string;
  street_address: string;
  city: string;
  state_region: string;
  postal_code: string;
  country: string;
  latitude: string;
  longitude: string;
  price_range: string;
  cuisine_type: string;
  tagline: string;
}

function mapCorporate(row: CorporateRow) {
  return {
    isLiveAcceptingBookings: Boolean(row.is_live_accepting_bookings),
    telephone: row.telephone,
    conciergeEmail: row.concierge_email,
    streetAddress: row.street_address,
    city: row.city,
    stateRegion: row.state_region,
    postalCode: row.postal_code,
    country: row.country,
    latitude: row.latitude,
    longitude: row.longitude,
    priceRange: row.price_range,
    cuisineType: row.cuisine_type,
    tagline: row.tagline,
  };
}

router.get("/", async (_req, res) => {
  const [rows] = await pool.query<CorporateRow[]>(
    "SELECT * FROM corporate_profiles WHERE id = 1 LIMIT 1"
  );
  if (!rows[0]) {
    res.status(404).json({ error: "Corporate profile not found" });
    return;
  }
  res.json(mapCorporate(rows[0]));
});

router.put("/", requireAuth, requirePermission("settings.update"), async (req, res) => {
  const parsed = corporateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }

  const d = parsed.data;
  await pool.query(
    `INSERT INTO corporate_profiles (
      id, is_live_accepting_bookings, telephone, concierge_email,
      street_address, city, state_region, postal_code, country,
      latitude, longitude, price_range, cuisine_type, tagline
    ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      is_live_accepting_bookings = VALUES(is_live_accepting_bookings),
      telephone = VALUES(telephone),
      concierge_email = VALUES(concierge_email),
      street_address = VALUES(street_address),
      city = VALUES(city),
      state_region = VALUES(state_region),
      postal_code = VALUES(postal_code),
      country = VALUES(country),
      latitude = VALUES(latitude),
      longitude = VALUES(longitude),
      price_range = VALUES(price_range),
      cuisine_type = VALUES(cuisine_type),
      tagline = VALUES(tagline)`,
    [
      d.isLiveAcceptingBookings ?? true,
      d.telephone,
      d.conciergeEmail,
      d.streetAddress,
      d.city,
      d.stateRegion,
      d.postalCode,
      d.country,
      d.latitude,
      d.longitude,
      d.priceRange,
      d.cuisineType,
      d.tagline,
    ]
  );

  const [rows] = await pool.query<CorporateRow[]>(
    "SELECT * FROM corporate_profiles WHERE id = 1 LIMIT 1"
  );
  await recordActivity(
    req,
    "settings_updated",
    `Updated operations settings (Accepting bookings: ${
      d.isLiveAcceptingBookings ?? true ? "Live" : "Paused"
    })`
  );
  res.json(mapCorporate(rows[0]!));
});

export default router;
