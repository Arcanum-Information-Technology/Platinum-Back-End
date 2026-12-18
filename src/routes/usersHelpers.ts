import type { RowDataPacket } from "mysql2";
import { pool } from "../config/database";

export interface StaffUserRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  role: string;
  is_active: number;
  created_at: Date | string;
  updated_at: Date | string;
  role_id: number | null;
  role_name: string | null;
}

export function mapStaffUser(r: StaffUserRow) {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    roleId: r.role_id,
    role: r.role_name ?? (r.role === "SUPER_ADMIN" ? "Super Admin" : r.role),
    isActive: Boolean(r.is_active),
    createdAt:
      r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    updatedAt:
      r.updated_at instanceof Date ? r.updated_at.toISOString() : String(r.updated_at),
  };
}

export async function countActiveSuperAdmins(excludeUserId?: number): Promise<number> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(DISTINCT u.id) AS cnt
     FROM admin_users u
     JOIN user_roles ur ON ur.user_id = u.id
     JOIN roles r ON r.id = ur.role_id
     WHERE r.name = 'Super Admin' AND u.is_active = TRUE
     ${excludeUserId ? "AND u.id != ?" : ""}`,
    excludeUserId ? [excludeUserId] : []
  );
  return Number(rows[0]?.cnt ?? 0);
}

export async function isTargetSuperAdmin(userId: number): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT 1 FROM user_roles ur
     JOIN roles r ON r.id = ur.role_id
     WHERE ur.user_id = ? AND r.name = 'Super Admin' LIMIT 1`,
    [userId]
  );
  return rows.length > 0;
}

export async function queryPaginatedStaff(opts: {
  search: string;
  roleFilter: string;
  statusFilter: string;
  page: number;
  limit: number;
}) {
  const offset = (opts.page - 1) * opts.limit;
  const conds: string[] = [];
  const params: unknown[] = [];

  if (opts.search) {
    conds.push("(u.name LIKE ? OR u.email LIKE ?)");
    params.push(`%${opts.search}%`, `%${opts.search}%`);
  }
  if (opts.roleFilter && opts.roleFilter !== "all") {
    conds.push("r.name = ?");
    params.push(opts.roleFilter);
  }
  if (opts.statusFilter === "active") conds.push("u.is_active = TRUE");
  if (opts.statusFilter === "suspended") conds.push("u.is_active = FALSE");

  const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
  const baseFrom = `FROM admin_users u LEFT JOIN user_roles ur ON ur.user_id = u.id LEFT JOIN roles r ON r.id = ur.role_id`;

  const [countRows] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(DISTINCT u.id) AS total ${baseFrom} ${where}`,
    params
  );
  const totalFiltered = Number(countRows[0]?.total ?? 0);

  const [rows] = await pool.query<StaffUserRow[]>(
    `SELECT u.id, u.name, u.email, u.role, u.is_active, u.created_at, u.updated_at, r.id AS role_id, r.name AS role_name
     ${baseFrom} ${where} ORDER BY u.created_at DESC, u.id DESC LIMIT ? OFFSET ?`,
    [...params, opts.limit, offset]
  );
  const [statsRows] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) AS total, SUM(CASE WHEN is_active = TRUE THEN 1 ELSE 0 END) AS active,
     SUM(CASE WHEN is_active = FALSE THEN 1 ELSE 0 END) AS suspended FROM admin_users`
  );
  const [roleCountRows] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS cnt FROM roles");

  return {
    users: rows.map(mapStaffUser),
    pagination: {
      page: opts.page,
      limit: opts.limit,
      total: totalFiltered,
      totalPages: Math.max(1, Math.ceil(totalFiltered / opts.limit)),
    },
    stats: {
      total: Number(statsRows[0]?.total ?? 0),
      active: Number(statsRows[0]?.active ?? 0),
      suspended: Number(statsRows[0]?.suspended ?? 0),
      rolesCount: Number(roleCountRows[0]?.cnt ?? 0),
    },
  };
}
