CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name VARCHAR(50) NOT NULL CHECK (char_length(btrim(name)) >= 2),
  email VARCHAR(254) NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('ADMIN', 'USER')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX users_email_lower_unique_idx ON users (lower(email));

CREATE TABLE greenhouses (
  id TEXT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  crop VARCHAR(100) NOT NULL,
  area DOUBLE PRECISION NOT NULL CHECK (area > 0 AND area <= 100000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
