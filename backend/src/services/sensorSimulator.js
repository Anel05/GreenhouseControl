import { pool } from "../db/pool.js";
import { thresholdsFromRow } from "./cropThresholds.js";

const metricSettings = {
  temperature: { base: 23.5, spread: 2.4, unit: "°C", title: "Температура воздуха", icon: "thermometer", low: 10, high: 30 },
  humidity: { base: 64, spread: 9, unit: "%", title: "Влажность воздуха", icon: "droplets", low: 30, high: 85 },
  co2: { base: 780, spread: 160, unit: "ppm", title: "Уровень CO₂", icon: "wind", low: 250, high: 1500 },
  soil: { base: 48, spread: 11, unit: "%", title: "Влажность почвы", icon: "sprout", low: 25, high: 85 },
};

export function isOutOfRange(metric, value, greenhouseThresholds) {
  const settings = metricSettings[metric];
  const range = greenhouseThresholds?.[metric] ?? { min: settings?.low, max: settings?.high };
  return !settings || value < range.min || value > range.max;
}

function randomValue(metric, greenhouseThresholds) {
  const settings = metricSettings[metric];
  const range = greenhouseThresholds[metric];
  const midpoint = (range.min + range.max) / 2;
  const spread = Math.min(settings.spread, (range.max - range.min) * 0.18);
  return Number((midpoint + (Math.random() * 2 - 1) * spread).toFixed(1));
}

// Every 10th cycle one sensor reports an out-of-range value so alerts can be demonstrated.
// The sensor rotates through the whole list, so over time every sensor of every greenhouse gets one.
function simulatedValue(metric, index, sensorCount, sampleNumber, greenhouseThresholds) {
  const anomalyIndex = (sampleNumber / 10) % sensorCount;
  if (sampleNumber > 0 && sampleNumber % 10 === 0 && index === anomalyIndex) {
    const range = greenhouseThresholds[metric];
    const delta = Math.max(1, (range.max - range.min) * 0.08);
    const outOfRangeValue = sampleNumber % 20 === 10 ? range.min - delta : range.max + delta;
    return Number(outOfRangeValue.toFixed(1));
  }
  return randomValue(metric, greenhouseThresholds);
}

// Saves one reading and creates an alert when the metric goes from normal to out of range.
export async function recordReading(sensor, value, thresholds, db = pool) {
  const previous = await db.query(
    `SELECT value FROM sensor_readings WHERE sensor_id = $1 ORDER BY recorded_at DESC, id DESC LIMIT 1`,
    [sensor.id]
  );

  await db.query(
    `INSERT INTO sensor_readings (sensor_id, value) VALUES ($1, $2)`,
    [sensor.id, value]
  );

  const wasNormal = !previous.rows[0] || !isOutOfRange(sensor.metric, Number(previous.rows[0].value), thresholds);
  if (!isOutOfRange(sensor.metric, value, thresholds) || !wasNormal) return { alertCreated: false };

  const settings = metricSettings[sensor.metric];
  const range = thresholds[sensor.metric];
  await db.query(
    `INSERT INTO alerts (sensor_id, title, description, severity, value)
     VALUES ($1, $2, $3, 'warning', $4)`,
    [sensor.id, `Показатель вне нормы: ${settings.title.toLowerCase()}`,
      `${sensor.name}: ${value} ${settings.unit}; допустимый диапазон ${range.min}–${range.max} ${settings.unit}.`, value]
  );
  return { alertCreated: true };
}

export function createSensorSimulator({ intervalMs = 30_000 } = {}) {
  let sampleNumber = 0;
  let running = false;

  async function collectSample() {
    if (running) return;
    running = true;

    try {
      const { rows: sensors } = await pool.query(
        `SELECT s.id, s.name, s.metric,
                t.temperature_min, t.temperature_max,
                t.humidity_min, t.humidity_max,
                t.co2_min, t.co2_max, t.soil_min, t.soil_max
         FROM sensors s
         JOIN greenhouse_thresholds t ON t.greenhouse_id = s.greenhouse_id
         WHERE s.enabled = TRUE ORDER BY s.id`
      );

      for (const [index, sensor] of sensors.entries()) {
        const thresholds = thresholdsFromRow(sensor);
        const value = simulatedValue(sensor.metric, index, sensors.length, sampleNumber, thresholds);
        await recordReading(sensor, value, thresholds);
      }

      sampleNumber += 1;
      console.log(`Симулятор записал показания для ${sensors.length} датчиков.`);
    } catch (error) {
      console.error("Не удалось сохранить показания симулятора:", error.message);
    } finally {
      running = false;
    }
  }

  void collectSample();
  const timer = setInterval(collectSample, intervalMs);
  timer.unref?.();

  return () => clearInterval(timer);
}

export const monitoringMetrics = metricSettings;
