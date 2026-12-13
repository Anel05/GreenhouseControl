import { Router } from "express";
import { z } from "zod";
import OpenAI from "openai";

import { authenticateToken } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";
import { pool } from "../db/pool.js";

const router = Router();

const messageSchema = z.object({
  message: z.string().trim().min(1).max(4000),
});

const SYSTEM_INSTRUCTIONS = `
Ты — Greenhouse AI, интеллектуальный помощник системы Greenhouse Control.

Твоя специализация:
- выращивание растений в теплицах;
- контроль микроклимата;
- температура воздуха;
- влажность воздуха;
- концентрация CO2;
- влажность почвы;
- анализ показаний датчиков;
- выявление причин отклонений;
- рекомендации по уходу за растениями.

Правила:
1. Отвечай на русском языке.
2. Используй данные PostgreSQL, переданные в контексте.
3. Не выдумывай показания датчиков и названия теплиц.
4. Если данных недостаточно, прямо сообщи об этом.
5. Объясняй обнаруженные отклонения и предлагай практические действия.
6. Не выдавай рекомендации за профессиональную диагностику.
7. Отвечай понятно, структурированно и по существу.
`;

router.use(authenticateToken, allowRoles("ADMIN", "USER"));

router.post("/chat", async (req, res, next) => {
  try {
    const parsed = messageSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        message: "Введите сообщение длиной от 1 до 4000 символов.",
      });
    }

    if (!process.env.OPENAI_API_KEY) {
      return res.status(503).json({
        message: "AI-сервис пока не настроен.",
      });
    }

    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });

    // Получаем последние показания датчиков по каждой теплице.
    const monitoringResult = await pool.query(`
      SELECT
        g.name AS greenhouse,
        s.name AS sensor,
        s.metric,
        s.enabled,
        latest.value,
        latest.recorded_at,
        t.temperature_min,
        t.temperature_max,
        t.humidity_min,
        t.humidity_max,
        t.co2_min,
        t.co2_max,
        t.soil_min,
        t.soil_max
      FROM sensors s
      JOIN greenhouses g ON g.id = s.greenhouse_id
      LEFT JOIN greenhouse_thresholds t
        ON t.greenhouse_id = g.id
      LEFT JOIN LATERAL (
        SELECT value, recorded_at
        FROM sensor_readings
        WHERE sensor_id = s.id
        ORDER BY recorded_at DESC
        LIMIT 1
      ) latest ON TRUE
      ORDER BY g.name, s.metric
    `);

    // Получаем последние предупреждения.
    const alertsResult = await pool.query(`
      SELECT
        g.name AS greenhouse,
        s.name AS sensor,
        a.title,
        a.description,
        a.severity,
        a.value,
        a.is_read,
        a.created_at
      FROM alerts a
      JOIN sensors s ON s.id = a.sensor_id
      JOIN greenhouses g ON g.id = s.greenhouse_id
      ORDER BY a.created_at DESC
      LIMIT 10
    `);

    const greenhouseContext = {
      monitoring: monitoringResult.rows,
      recentAlerts: alertsResult.rows,
    };

    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-6.2-sol",
      instructions: SYSTEM_INSTRUCTIONS,
      input: `
Данные системы Greenhouse Control из PostgreSQL:

${JSON.stringify(greenhouseContext, null, 2)}

Пользователь: ${req.user.name}
Роль: ${req.user.role}

Вопрос пользователя:
${parsed.data.message}
`,
    });

    res.json({
      answer: response.output_text,
    });
  } catch (error) {
    console.error("AI chat error:", error.message);

    if (error.status === 401) {
      return res.status(502).json({
        message: "Не удалось авторизовать AI-сервис. Проверьте API-ключ.",
      });
    }

    if (error.status === 429) {
      return res.status(503).json({
        message: "Превышен лимит запросов AI-сервиса. Попробуйте позже.",
      });
    }

    next(error);
  }
});

export default router;
