import "dotenv/config";

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import authRoutes from "./routes/authRoutes.js";
import greenhouseRoutes from "./routes/greenhouseRoutes.js";
import monitoringRoutes from "./routes/monitoringRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import quizRoutes from "./routes/quizRoutes.js";
import { pool } from "./db/pool.js";
import { createSensorSimulator } from "./services/sensorSimulator.js";

const app = express();

const PORT = process.env.PORT || 3000;
const FRONTEND_URL =
  process.env.FRONTEND_URL || "http://localhost:5173";

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is not configured in .env");
}

app.disable("x-powered-by");

app.use(helmet());

app.use(
  cors({
    origin: FRONTEND_URL,
    credentials: true,
  })
);

app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

// Ограничение частоты запросов
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

app.use("/api", apiLimiter);

// Проверка работоспособности сервера
app.get("/api/health", (req, res) => {
  res.json({
    status: "OK",
    message: "Greenhouse Control API is running",
  });
});

// Маршруты авторизации
app.use("/api/auth", authRoutes);

// Маршруты теплиц
app.use("/api/greenhouses", greenhouseRoutes);
app.use("/api/monitoring", monitoringRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/quiz", quizRoutes);

// Неизвестный маршрут
app.use((req, res) => {
  res.status(404).json({
    message: "Route not found",
  });
});

// Общая обработка ошибок
app.use((error, req, res, next) => {
  console.error(error);

  res.status(500).json({
    message: "Внутренняя ошибка сервера",
  });
});

async function start() {
  try {
    await pool.query("SELECT 1");
  } catch (error) {
    console.error("Не удалось подключиться к PostgreSQL.", error.message);
    await pool.end();
    process.exitCode = 1;
    return;
  }

  const intervalMs = Number(process.env.SIMULATION_INTERVAL_MS || 30_000);
  const stopSimulator = createSensorSimulator({
    intervalMs: Number.isFinite(intervalMs) && intervalMs >= 5_000 ? intervalMs : 30_000,
  });
  const server = app.listen(PORT, () => {
    console.log(`Backend server running: http://localhost:${PORT}`);
  });

  const shutdown = () => {
    stopSimulator();
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

start();

