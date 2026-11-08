CREATE TABLE greenhouse_thresholds (
  greenhouse_id TEXT PRIMARY KEY REFERENCES greenhouses(id) ON DELETE CASCADE,
  temperature_min DOUBLE PRECISION NOT NULL DEFAULT 10,
  temperature_max DOUBLE PRECISION NOT NULL DEFAULT 30,
  humidity_min DOUBLE PRECISION NOT NULL DEFAULT 30,
  humidity_max DOUBLE PRECISION NOT NULL DEFAULT 85,
  co2_min DOUBLE PRECISION NOT NULL DEFAULT 250,
  co2_max DOUBLE PRECISION NOT NULL DEFAULT 1500,
  soil_min DOUBLE PRECISION NOT NULL DEFAULT 25,
  soil_max DOUBLE PRECISION NOT NULL DEFAULT 85,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (temperature_min < temperature_max),
  CHECK (humidity_min < humidity_max),
  CHECK (co2_min < co2_max),
  CHECK (soil_min < soil_max),
  CHECK (humidity_min >= 0 AND humidity_max <= 100),
  CHECK (soil_min >= 0 AND soil_max <= 100),
  CHECK (co2_min >= 0)
);

ALTER TABLE sensors DROP CONSTRAINT IF EXISTS sensors_greenhouse_id_metric_key;

INSERT INTO greenhouse_thresholds (
  greenhouse_id, temperature_min, temperature_max,
  humidity_min, humidity_max, co2_min, co2_max, soil_min, soil_max
)
SELECT id,
  CASE WHEN lower(crop) LIKE '%огур%' THEN 20 WHEN lower(crop) LIKE '%перец%' THEN 18 WHEN lower(crop) LIKE '%салат%' THEN 15 WHEN lower(crop) LIKE '%томат%' THEN 18 ELSE 10 END,
  CASE WHEN lower(crop) LIKE '%огур%' THEN 30 WHEN lower(crop) LIKE '%перец%' THEN 30 WHEN lower(crop) LIKE '%салат%' THEN 24 ELSE 30 END,
  CASE WHEN lower(crop) LIKE '%огур%' THEN 60 WHEN lower(crop) LIKE '%перец%' THEN 45 WHEN lower(crop) LIKE '%салат%' THEN 50 WHEN lower(crop) LIKE '%томат%' THEN 45 ELSE 30 END,
  CASE WHEN lower(crop) LIKE '%огур%' THEN 85 WHEN lower(crop) LIKE '%перец%' THEN 70 WHEN lower(crop) LIKE '%салат%' THEN 75 WHEN lower(crop) LIKE '%томат%' THEN 75 ELSE 85 END,
  CASE WHEN lower(crop) LIKE ANY (ARRAY['%огур%', '%перец%', '%салат%', '%томат%']) THEN 400 ELSE 250 END,
  CASE WHEN lower(crop) LIKE '%салат%' THEN 1000 WHEN lower(crop) LIKE ANY (ARRAY['%огур%', '%перец%', '%томат%']) THEN 1200 ELSE 1500 END,
  CASE WHEN lower(crop) LIKE '%огур%' THEN 50 WHEN lower(crop) LIKE ANY (ARRAY['%перец%', '%салат%', '%томат%']) THEN 40 ELSE 25 END,
  CASE WHEN lower(crop) LIKE '%огур%' THEN 80 WHEN lower(crop) LIKE '%перец%' OR lower(crop) LIKE '%томат%' THEN 75 WHEN lower(crop) LIKE '%салат%' THEN 70 ELSE 85 END
FROM greenhouses
ON CONFLICT (greenhouse_id) DO NOTHING;
