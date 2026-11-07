import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

const requiredDatabaseSettings = ["PGHOST", "PGDATABASE", "PGUSER", "PGPASSWORD"];
const missingDatabaseSettings = requiredDatabaseSettings.filter(
  (setting) => !process.env[setting]
);

if (missingDatabaseSettings.length > 0) {
  throw new Error(
    `PostgreSQL settings are missing in backend/.env: ${missingDatabaseSettings.join(", ")}`
  );
}

export const pool = new Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 2_000,
});

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL pool error:", error.message);
});
