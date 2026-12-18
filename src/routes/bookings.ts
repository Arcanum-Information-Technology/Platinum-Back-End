import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { z } from "zod";
import { pool } from "../config/database";
import { recordActivity } from "../utils/activityLogger";
import { requireAuth } from "../middleware/auth";
import { requirePermission } from "../utils/rbac";


const router = Router();

const createBookingSchema = z.object({
  guestName: z.string().min(1),
  guestEmail: z.string().email(),
  guestPhone: z.string().min(1),
  brandSlug: z.string().min(1),
  date: z.string().optional().default(() => new Date().toISOString().slice(0, 10)),
  time: z.string().optional().default("Flexible"),
  partySize: z.number().int().positive().optional().default(2),
  specialRequest: z.string().optional(),
});

const statusSchema = z.object({
  status: z.enum(["pending", "contacted", "confirmed", "completed", "cancelled"]),
});

interface BookingRow extends RowDataPacket {
  code: string;
  guest_name: string;
  guest_email: string;
  guest_phone: string;
  brand_name: string;
  brand_slug: string;
  booking_date: string;
  booking_time: string;
  party_size: number;
  status: string;
  special_request: string | null;
  created_at: Date;
}

function mapBooking(row: BookingRow) {
  return {
    code: row.code,
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    guestPhone: row.guest_phone,
    brand: { name: row.brand_name, slug: row.brand_slug },
    date: row.booking_date,
    time: row.booking_time,
    partySize: row.party_size,
    status: row.status,
    specialRequest: row.special_request,
    createdAt: row.created_at,
  };
}

router.get("/", requireAuth, requirePermission("messages.view"), async (_req, res) => {
  const [rows] = await pool.query<BookingRow[]>(
    `SELECT b.code, b.guest_name, b.guest_email, b.guest_phone,
            br.name AS brand_name, br.slug AS brand_slug,
            b.booking_date, b.booking_time, b.party_size, b.status,
            b.special_request, b.created_at
     FROM bookings b
     JOIN brands br ON br.id = b.brand_id
     ORDER BY b.created_at DESC`
  );
  res.json(rows.map(mapBooking));
});

router.post("/", async (req, res) => {
  const [corpRows] = await pool.query<RowDataPacket[]>(
    "SELECT is_live_accepting_bookings FROM corporate_profiles WHERE id = 1 LIMIT 1"
  );
  if (corpRows[0] && !corpRows[0].is_live_accepting_bookings) {
    res.status(403).json({
      error: "Online table reservations are currently paused. Please contact our concierge directly.",
    });
    return;
  }

  const parsed = createBookingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Validation failed", details: parsed.error.flatten() });
    return;
  }

  const [brandRows] = await pool.query<RowDataPacket[]>(
    "SELECT id FROM brands WHERE slug = ? LIMIT 1",
    [parsed.data.brandSlug]
  );
  if (!brandRows[0]) {
    res.status(404).json({ error: "Brand not found" });
    return;
  }

  const code = `BK-${Math.floor(1000 + Math.random() * 9000)}`;
  await pool.query(
    `INSERT INTO bookings (code, guest_name, guest_email, guest_phone, brand_id, booking_date, booking_time, party_size, special_request)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      code,
      parsed.data.guestName,
      parsed.data.guestEmail,
      parsed.data.guestPhone,
      brandRows[0].id,
      parsed.data.date,
      parsed.data.time,
      parsed.data.partySize,
      parsed.data.specialRequest ?? null,
    ]
  );

  const [rows] = await pool.query<BookingRow[]>(
    `SELECT b.code, b.guest_name, b.guest_email, b.guest_phone,
            br.name AS brand_name, br.slug AS brand_slug,
            b.booking_date, b.booking_time, b.party_size, b.status,
            b.special_request, b.created_at
     FROM bookings b
     JOIN brands br ON br.id = b.brand_id
     WHERE b.code = ? LIMIT 1`,
    [code]
  );
  res.status(201).json(mapBooking(rows[0]!));
  await recordActivity(
    req,
    "booking_submitted",
    `New booking inquiry from ${parsed.data.guestName} (${parsed.data.guestEmail})`
  );
});

router.patch("/:code", requireAuth, requirePermission("messages.update"), async (req, res) => {
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }

  await pool.query("UPDATE bookings SET status = ? WHERE code = ?", [
    parsed.data.status,
    req.params.code,
  ]);

  const [rows] = await pool.query<BookingRow[]>(
    `SELECT b.code, b.guest_name, b.guest_email, b.guest_phone,
            br.name AS brand_name, br.slug AS brand_slug,
            b.booking_date, b.booking_time, b.party_size, b.status,
            b.special_request, b.created_at
     FROM bookings b
     JOIN brands br ON br.id = b.brand_id
     WHERE b.code = ? LIMIT 1`,
    [req.params.code]
  );
  if (!rows[0]) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }
  await recordActivity(
    req,
    "booking_updated",
    `Updated booking ${req.params.code} for '${rows[0].guest_name}' to '${parsed.data.status}'`
  );
  res.json(mapBooking(rows[0]));
});

router.delete("/:code", requireAuth, requirePermission("messages.delete"), async (req, res) => {
  const [existing] = await pool.query<RowDataPacket[]>(
    "SELECT guest_name FROM bookings WHERE code = ? LIMIT 1",
    [req.params.code]
  );
  await pool.query("DELETE FROM bookings WHERE code = ?", [req.params.code]);
  await recordActivity(
    req,
    "message_deleted",
    existing[0]
      ? `Deleted booking inquiry from '${existing[0].guest_name}'`
      : `Deleted booking ${req.params.code}`
  );
  res.json({ ok: true });
});

export default router;
