import { Router } from "express";
import type { RowDataPacket } from "mysql2";
import { pool } from "../config/database";
import { requireAuth } from "../middleware/auth";

const router = Router();

interface ActivityLogRow extends RowDataPacket {
  id: number;
  actor_name: string;
  actor_email: string | null;
  action: string;
  description: string;
  ip_address: string;
  created_at: Date | string;
}

router.get("/", requireAuth, async (req, res) => {
  const search =
    typeof req.query.search === "string" ? req.query.search.trim() : "";
  const action =
    typeof req.query.action === "string" ? req.query.action.trim() : "";

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (action && action !== "all") {
    conditions.push("action = ?");
    params.push(action);
  }

  if (search) {
    conditions.push(
      "(actor_name LIKE ? OR actor_email LIKE ? OR action LIKE ? OR description LIKE ? OR ip_address LIKE ?)"
    );
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const [rows] = await pool.query<ActivityLogRow[]>(
    `SELECT id, actor_name, actor_email, action, description, ip_address, created_at
     FROM activity_logs
     ${where}
     ORDER BY created_at DESC, id DESC
     LIMIT 200`,
    params
  );

  res.json(
    rows.map((r) => ({
      id: r.id,
      actorName: r.actor_name,
      actorEmail: r.actor_email,
      action: r.action,
      description: r.description,
      ipAddress: r.ip_address,
      createdAt:
        r.created_at instanceof Date
          ? r.created_at.toISOString()
          : String(r.created_at),
    }))
  );
});

export default router;
