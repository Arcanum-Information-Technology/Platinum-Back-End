import type { Request, Response } from "express";
import type { RowDataPacket } from "mysql2";
import { pool } from "../config/database";

export async function getHealth(_req: Request, res: Response): Promise<void> {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT 1 + 1 AS result, NOW() AS server_time, VERSION() AS version"
    );
    res.json({
      ok: true,
      service: "platinum-hospitality-api",
      db: rows[0] ?? null,
    });
  } catch (err) {
    const e = err as { code?: string; message?: string };
    res.status(503).json({
      ok: false,
      service: "platinum-hospitality-api",
      error: e.message || e.code || "Database connection failed",
    });
  }
}
