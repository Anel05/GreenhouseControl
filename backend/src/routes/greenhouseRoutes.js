import { Router } from "express";
import { z } from "zod";

import { authenticateToken } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";
import { pool } from "../db/pool.js";
import { defaultThresholdsForCrop, thresholdsToColumns } from "../services/cropThresholds.js";

const router = Router();

const thresholdsSchema = z.object({
  temperatureMin: z.coerce.number().min(-10).max(60),
  temperatureMax: z.coerce.number().min(-10).max(60),
  humidityMin: z.coerce.number().min(0).max(100),
  humidityMax: z.coerce.number().min(0).max(100),
  co2Min: z.coerce.number().min(0).max(10000),
  co2Max: z.coerce.number().min(0).max(10000),
  soilMin: z.coerce.number().min(0).max(100),
  soilMax: z.coerce.number().min(0).max(100),
}).superRefine((thresholds, context) => {
  for (const [minimum, maximum] of [
    ["temperatureMin", "temperatureMax"],
    ["humidityMin", "humidityMax"],
    ["co2Min", "co2Max"],
    ["soilMin", "soilMax"],
  ]) {
    if (thresholds[minimum] >= thresholds[maximum]) {
      context.addIssue({ code: "custom", path: [maximum], message: "Верхний предел должен быть больше нижнего." });
    }
  }
});

const greenhouseSchema = z.object({
  name: z.string().trim().min(2).max(100),
  crop: z.string().trim().min(2).max(100),
  area: z.coerce.number().positive().max(100000),
  thresholds: thresholdsSchema.optional(),
});

async function saveThresholds(client, greenhouseId, crop, thresholds) {
  const values = thresholdsToColumns(thresholds ?? defaultThresholdsForCrop(crop));
  await client.query(
    `INSERT INTO greenhouse_thresholds (
       greenhouse_id, temperature_min, temperature_max,
       humidity_min, humidity_max, co2_min, co2_max, soil_min, soil_max, updated_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
     ON CONFLICT (greenhouse_id) DO UPDATE SET
       temperature_min = EXCLUDED.temperature_min,
       temperature_max = EXCLUDED.temperature_max,
       humidity_min = EXCLUDED.humidity_min,
       humidity_max = EXCLUDED.humidity_max,
       co2_min = EXCLUDED.co2_min,
       co2_max = EXCLUDED.co2_max,
       soil_min = EXCLUDED.soil_min,
       soil_max = EXCLUDED.soil_max,
       updated_at = NOW()`,
    [greenhouseId, ...values]
  );
}

async function ensureDefaultSensors(client, greenhouseId, greenhouseName) {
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
    [greenhouseId, greenhouseName]
  );
}

function presentGreenhouse(row) {
  return {
    id: row.id,
    name: row.name,
    crop: row.crop,
    area: row.area,
    thresholds: {
      temperatureMin: Number(row.temperature_min),
      temperatureMax: Number(row.temperature_max),
      humidityMin: Number(row.humidity_min),
      humidityMax: Number(row.humidity_max),
      co2Min: Number(row.co2_min),
      co2Max: Number(row.co2_max),
      soilMin: Number(row.soil_min),
      soilMax: Number(row.soil_max),
    },
  };
}

const greenhouseSelect = `
  SELECT g.id, g.name, g.crop, g.area,
         t.temperature_min, t.temperature_max,
         t.humidity_min, t.humidity_max,
         t.co2_min, t.co2_max, t.soil_min, t.soil_max
  FROM greenhouses g
  LEFT JOIN greenhouse_thresholds t ON t.greenhouse_id = g.id
`;

router.get("/", authenticateToken, allowRoles("ADMIN", "USER"), async (req, res, next) => {
  try {
    const { rows } = await pool.query(`${greenhouseSelect} ORDER BY g.id`);
    res.json({ message: "Список теплиц", greenhouses: rows.map(presentGreenhouse) });
  } catch (error) { next(error); }
});

router.post("/", authenticateToken, allowRoles("ADMIN"), async (req, res, next) => {
  const validation = greenhouseSchema.safeParse(req.body);
  if (!validation.success) {
    return res.status(400).json({ message: "Проверьте данные теплицы и диапазоны датчиков.", errors: validation.error.flatten().fieldErrors });
  }

  const client = await pool.connect();
  try {
    const greenhouse = { id: crypto.randomUUID(), ...validation.data };
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO greenhouses (id, name, crop, area) VALUES ($1, $2, $3, $4)`,
      [greenhouse.id, greenhouse.name, greenhouse.crop, greenhouse.area]
    );
    await saveThresholds(client, greenhouse.id, greenhouse.crop, greenhouse.thresholds);
    await ensureDefaultSensors(client, greenhouse.id, greenhouse.name);
    await client.query("COMMIT");

    const { rows } = await pool.query(`${greenhouseSelect} WHERE g.id = $1`, [greenhouse.id]);
    res.status(201).json({ message: "Теплица добавлена", greenhouse: presentGreenhouse(rows[0]) });
  } catch (error) {
    await client.query("ROLLBACK");
    next(error);
  } finally { client.release(); }
});

router.put("/:id", authenticateToken, allowRoles("ADMIN"), async (req, res, next) => {
  const validation = greenhouseSchema.safeParse(req.body);
  if (!validation.success) {
    return res.status(400).json({ message: "Проверьте данные теплицы и диапазоны датчиков.", errors: validation.error.flatten().fieldErrors });
  }

  const client = await pool.connect();
  try {
    const greenhouse = validation.data;
    await client.query("BEGIN");
    const { rowCount } = await client.query(
      `UPDATE greenhouses SET name = $1, crop = $2, area = $3 WHERE id = $4`,
      [greenhouse.name, greenhouse.crop, greenhouse.area, req.params.id]
    );
    if (!rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Теплица не найдена." });
    }

    await saveThresholds(client, req.params.id, greenhouse.crop, greenhouse.thresholds);
    await client.query("COMMIT");
    const { rows } = await pool.query(`${greenhouseSelect} WHERE g.id = $1`, [req.params.id]);
    res.json({ message: "Изменения сохранены", greenhouse: presentGreenhouse(rows[0]) });
  } catch (error) {
    await client.query("ROLLBACK");
    next(error);
  } finally { client.release(); }
});

router.delete("/:id", authenticateToken, allowRoles("ADMIN"), async (req, res, next) => {
  try {
    const result = await pool.query(`DELETE FROM greenhouses WHERE id = $1 RETURNING id`, [req.params.id]);
    if (result.rowCount === 0) return res.status(404).json({ message: "Теплица не найдена" });
    res.json({ message: "Теплица удалена" });
  } catch (error) { next(error); }
});

export default router;
