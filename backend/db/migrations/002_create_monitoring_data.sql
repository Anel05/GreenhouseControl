CREATE TABLE sensors (
  id TEXT PRIMARY KEY,
  greenhouse_id TEXT NOT NULL REFERENCES greenhouses(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  metric TEXT NOT NULL CHECK (metric IN ('temperature', 'humidity', 'co2', 'soil')),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (greenhouse_id, metric)
);

CREATE TABLE sensor_readings (
  id BIGSERIAL PRIMARY KEY,
  sensor_id TEXT NOT NULL REFERENCES sensors(id) ON DELETE CASCADE,
  value DOUBLE PRECISION NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX sensor_readings_sensor_time_idx
  ON sensor_readings (sensor_id, recorded_at DESC);

CREATE TABLE alerts (
  id BIGSERIAL PRIMARY KEY,
  sensor_id TEXT NOT NULL REFERENCES sensors(id) ON DELETE CASCADE,
  title VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('warning', 'info')),
  value DOUBLE PRECISION NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO sensors (id, greenhouse_id, name, metric)
SELECT g.id || ':' || metric.metric,
       g.id,
       metric.name || ' — ' || g.name,
       metric.metric
FROM greenhouses AS g
CROSS JOIN (VALUES
  ('temperature', 'Датчик температуры'),
  ('humidity', 'Датчик влажности воздуха'),
  ('co2', 'Датчик CO₂'),
  ('soil', 'Датчик влажности почвы')
) AS metric(metric, name)
ON CONFLICT (greenhouse_id, metric) DO NOTHING;
