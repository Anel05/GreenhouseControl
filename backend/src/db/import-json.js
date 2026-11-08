import "dotenv/config";
import bcrypt from "bcryptjs";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";
import { defaultThresholdsForCrop, thresholdsToColumns } from "../services/cropThresholds.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDirectory = path.resolve(__dirname, "../../data");

async function readJsonFile(fileName) {
  try {
    const contents = await fs.readFile(path.join(dataDirectory, fileName), "utf8");
    return JSON.parse(contents);
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function importLegacyData() {
  const greenhouses = await readJsonFile("greenhouses.json");
  const users = await readJsonFile("users.json");

  if (!Array.isArray(greenhouses) || !Array.isArray(users)) {
    throw new Error("Legacy JSON files must contain arrays");
  }

  const client = await pool.connect();
  let importedGreenhouses = 0;
  let importedUsers = 0;

  try {
    await client.query("BEGIN");

    for (const greenhouse of greenhouses) {
      const result = await client.query(
        `INSERT INTO greenhouses (id, name, crop, area)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO NOTHING`,
        [greenhouse.id, greenhouse.name, greenhouse.crop, Number(greenhouse.area)]
      );
      importedGreenhouses += result.rowCount;

      const thresholdValues = thresholdsToColumns(defaultThresholdsForCrop(greenhouse.crop));
      await client.query(
        `INSERT INTO greenhouse_thresholds (
           greenhouse_id, temperature_min, temperature_max,
           humidity_min, humidity_max, co2_min, co2_max, soil_min, soil_max
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (greenhouse_id) DO NOTHING`,
        [greenhouse.id, ...thresholdValues]
      );
      await client.query(
        `INSERT INTO sensors (id, greenhouse_id, name, metric)
         SELECT $1 || ':' || metric, $1, sensor_name || ' — ' || $2, metric
         FROM (VALUES
           ('temperature', 'Датчик температуры'),
           ('humidity', 'Датчик влажности воздуха'),
           ('co2', 'Датчик CO₂'),
           ('soil', 'Датчик влажности почвы')
         ) AS defaults(metric, sensor_name)
         ON CONFLICT (id) DO NOTHING`,
        [greenhouse.id, greenhouse.name]
      );
    }

    for (const user of users) {
      const legacyPassword = user.passwordHash ?? user.password;
      if (!legacyPassword) {
        throw new Error(`User ${user.email ?? user.id} has no password`);
      }

      const passwordHash = /^\$2[aby]\$/.test(legacyPassword)
        ? legacyPassword
        : await bcrypt.hash(legacyPassword, 12);
      const role = user.role === "ADMIN" ? "ADMIN" : "USER";

      const result = await client.query(
        `INSERT INTO users (id, name, email, password_hash, role, created_at)
         VALUES ($1, $2, lower($3), $4, $5, COALESCE($6::timestamptz, NOW()))
         ON CONFLICT (id) DO NOTHING`,
        [user.id, user.name, user.email, passwordHash, role, user.createdAt ?? null]
      );
      importedUsers += result.rowCount;
    }

    await client.query("COMMIT");
    console.log(
      `Imported ${importedGreenhouses} greenhouses and ${importedUsers} users. Existing rows were left unchanged.`
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

try {
  await importLegacyData();
} catch (error) {
  console.error("Legacy data import failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
