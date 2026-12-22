import mysql from "mysql2/promise";
import { config } from "./env";

export const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  connectionLimit: config.db.connectionLimit,
  waitForConnections: true,
  queueLimit: 0,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10000,
  ...(config.db.ssl ? { ssl: { rejectUnauthorized: false } } : {}),
  allowPublicKeyRetrieval: true,
} as mysql.PoolOptions);
