import { Router } from "express";
import { z } from "zod";
import { authenticateToken } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";
import { pool } from "../db/pool.js";
import { isOutOfRange, monitoringMetrics } from "../services/sensorSimulator.js";
import { thresholdsFromRow } from "../services/cropThresholds.js";

const router = Router();
const sensorSchema = z.object({
  greenhouseId: z.string().min(1),
  name: z.string().trim().min(2).max(120),
  metric: z.enum(["temperature", "humidity", "co2", "soil"]),
});

router.use(authenticateToken, allowRoles("ADMIN", "USER"));

router.get("/sensors", async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT s.id, s.name, s.metric, s.enabled, g.name AS greenhouse_name,
             latest.value, latest.recorded_at
      FROM sensors s
      JOIN greenhouses g ON g.id = s.greenhouse_id
      LEFT JOIN LATERAL (
        SELECT value, recorded_at FROM sensor_readings
        WHERE sensor_id = s.id ORDER BY recorded_at DESC LIMIT 1
      ) latest ON TRUE
      ORDER BY g.name, s.metric
    `);
    res.json({ sensors: rows });
  } catch (error) { next(error); }
});

router.post("/sensors", allowRoles("ADMIN"), async (req, res, next) => {
  try {
    const parsed = sensorSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Проверьте данные датчика." });
    const { greenhouseId, name, metric } = parsed.data;
    const id = crypto.randomUUID();
    const { rows } = await pool.query(
      `INSERT INTO sensors (id, greenhouse_id, name, metric)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, metric, enabled`,
      [id, greenhouseId, name, metric]
    );
    res.status(201).json({ sensor: rows[0] });
  } catch (error) {
    if (error.code === "23503") return res.status(404).json({ message: "Теплица не найдена." });
    if (error.code === "23505") return res.status(409).json({ message: "Такой датчик уже есть в этой теплице." });
    next(error);
  }
});

router.patch("/sensors/:id", allowRoles("ADMIN"), async (req, res, next) => {
  try {
    const parsed = z.object({ enabled: z.boolean() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Укажите состояние датчика." });
    const { rows } = await pool.query(
      `UPDATE sensors SET enabled = $1 WHERE id = $2 RETURNING id, enabled`,
      [parsed.data.enabled, req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ message: "Датчик не найден." });
    res.json({ sensor: rows[0] });
  } catch (error) { next(error); }
});

router.delete("/sensors/:id", allowRoles("ADMIN"), async (req, res, next) => {
  try {
    const { rowCount } = await pool.query(`DELETE FROM sensors WHERE id = $1`, [req.params.id]);
    if (!rowCount) return res.status(404).json({ message: "Датчик не найден." });
    res.json({ message: "Датчик удалён." });
  } catch (error) { next(error); }
});

router.get("/readings", async (req, res, next) => {
  try {
    const metric = req.query.metric;
    if (metric && !["temperature", "humidity", "co2", "soil"].includes(metric)) {
      return res.status(400).json({ message: "Неизвестный тип показателя." });
    }
    const { rows } = await pool.query(`
      WITH buckets AS (
        SELECT date_trunc('second', r.recorded_at) AS recorded_at,
               AVG(r.value) FILTER (WHERE s.metric = 'temperature') AS temperature,
               AVG(r.value) FILTER (WHERE s.metric = 'humidity') AS humidity,
               AVG(r.value) FILTER (WHERE s.metric = 'co2') AS co2,
               AVG(r.value) FILTER (WHERE s.metric = 'soil') AS soil
        FROM sensor_readings r JOIN sensors s ON s.id = r.sensor_id
        WHERE s.enabled = TRUE AND r.recorded_at >= NOW() - INTERVAL '24 hours'
        GROUP BY date_trunc('second', r.recorded_at)
      )
      SELECT recorded_at, temperature, humidity, co2, soil
      FROM buckets ORDER BY recorded_at DESC LIMIT 200
    `);
    res.json({ readings: rows.reverse() });
  } catch (error) { next(error); }
});

router.get("/summary", async (req, res, next) => {
  try {
    const [greenhouses, sensors, latest, alerts, unreadAlerts, readings] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS count FROM greenhouses`),
      pool.query(`SELECT COUNT(*)::int AS count FROM sensors WHERE enabled = TRUE`),
      pool.query(`
        SELECT DISTINCT ON (s.metric) s.metric, r.value, r.recorded_at,
               t.temperature_min, t.temperature_max,
               t.humidity_min, t.humidity_max,
               t.co2_min, t.co2_max, t.soil_min, t.soil_max
        FROM sensors s JOIN LATERAL (
          SELECT value, recorded_at FROM sensor_readings WHERE sensor_id = s.id
          ORDER BY recorded_at DESC LIMIT 1
        ) r ON TRUE
        JOIN greenhouse_thresholds t ON t.greenhouse_id = s.greenhouse_id
        WHERE s.enabled = TRUE ORDER BY s.metric, r.recorded_at DESC
      `),
      pool.query(`
        SELECT a.id, a.title, a.description, a.severity, a.is_read, a.created_at,
               s.metric, s.name AS sensor_name
        FROM alerts a JOIN sensors s ON s.id = a.sensor_id
        ORDER BY a.created_at DESC LIMIT 5
      `),
      pool.query(`SELECT COUNT(*)::int AS count FROM alerts WHERE is_read = FALSE`),
      pool.query(`
        WITH buckets AS (
          SELECT date_trunc('second', r.recorded_at) AS recorded_at,
                 AVG(r.value) FILTER (WHERE s.metric = 'temperature') AS temperature,
                 AVG(r.value) FILTER (WHERE s.metric = 'humidity') AS humidity
          FROM sensor_readings r JOIN sensors s ON s.id = r.sensor_id
          WHERE s.enabled = TRUE AND r.recorded_at >= NOW() - INTERVAL '24 hours'
          GROUP BY date_trunc('second', r.recorded_at)
        )
        SELECT recorded_at, temperature, humidity FROM buckets
        ORDER BY recorded_at DESC LIMIT 100
      `),
    ]);

    const metrics = Object.entries(monitoringMetrics).map(([metric, settings]) => {
      const reading = latest.rows.find((row) => row.metric === metric);
      const value = reading ? Number(reading.value) : null;
      return {
        id: metric, title: settings.title, value, unit: settings.unit,
        icon: settings.icon,
        status: value === null ? "Нет показаний" : isOutOfRange(metric, value, thresholdsFromRow(reading)) ? "Требует внимания" : "В норме",
        recordedAt: reading?.recorded_at ?? null,
      };
    });

    res.json({
      greenhouseCount: greenhouses.rows[0].count,
      activeSensorCount: sensors.rows[0].count,
      unreadAlertCount: unreadAlerts.rows[0].count,
      metrics,
      readings: readings.rows.reverse().map((row) => ({
        time: new Date(row.recorded_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        temperature: row.temperature === null ? null : Number(row.temperature),
        humidity: row.humidity === null ? null : Number(row.humidity),
      })),
      alerts: alerts.rows.map((alert) => ({
        id: alert.id, title: alert.title, description: alert.description,
        level: alert.severity === "warning" ? "Внимание" : "Информация",
        time: new Date(alert.created_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }),
      })),
    });
  } catch (error) { next(error); }
});

router.get("/alerts", async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT a.id, a.title, a.description, a.severity, a.is_read, a.value, a.created_at,
             s.metric, s.name AS sensor_name
      FROM alerts a JOIN sensors s ON s.id = a.sensor_id
      ORDER BY a.created_at DESC LIMIT 100
    `);
    res.json({ alerts: rows.map((alert) => ({
      ...alert,
      id: Number(alert.id),
      level: alert.severity === "warning" ? "Внимание" : "Информация",
      time: new Date(alert.created_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }),
    })) });
  } catch (error) { next(error); }
});

// Идентификатор предупреждения — целое число (BIGSERIAL); иначе предупреждение не найдено.
const isAlertId = (value) => /^\d{1,18}$/.test(value);

router.patch("/alerts/:id/read", async (req, res, next) => {
  if (!isAlertId(req.params.id)) return res.status(404).json({ message: "Предупреждение не найдено." });
  try {
    const { rows } = await pool.query(`UPDATE alerts SET is_read = TRUE WHERE id = $1 RETURNING id, is_read`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: "Предупреждение не найдено." });
    res.json({ alert: rows[0] });
  } catch (error) { next(error); }
});

router.delete("/alerts/:id", allowRoles("ADMIN"), async (req, res, next) => {
  if (!isAlertId(req.params.id)) return res.status(404).json({ message: "Предупреждение не найдено." });
  try {
    const { rowCount } = await pool.query(`DELETE FROM alerts WHERE id = $1`, [req.params.id]);
    if (!rowCount) return res.status(404).json({ message: "Предупреждение не найдено." });
    res.json({ message: "Предупреждение удалено." });
  } catch (error) { next(error); }
});

export default router;
