import { Router } from "express";
import { z } from "zod";

import { authenticateToken } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";
import { pool } from "../db/pool.js";

const router = Router();

const questionSchema = z
  .object({
    topic: z.string().trim().min(2).max(60),
    question: z.string().trim().min(5).max(300),
    options: z.array(z.string().trim().min(1).max(150)).min(2).max(6),
    correctIndex: z.coerce.number().int().min(0),
    explanation: z.string().trim().max(500).default(""),
    isActive: z.boolean().default(true),
  })
  .superRefine((data, context) => {
    if (data.correctIndex >= data.options.length) {
      context.addIssue({ code: "custom", path: ["correctIndex"], message: "Укажите правильный вариант из списка." });
    }
    const unique = new Set(data.options.map((option) => option.toLocaleLowerCase("ru-RU")));
    if (unique.size !== data.options.length) {
      context.addIssue({ code: "custom", path: ["options"], message: "Варианты ответа не должны повторяться." });
    }
  });

const attemptSchema = z.object({
  answers: z
    .array(z.object({ questionId: z.coerce.number().int().positive(), optionIndex: z.coerce.number().int().min(0) }))
    .min(1)
    .max(20)
    .refine((answers) => new Set(answers.map((answer) => answer.questionId)).size === answers.length, {
      message: "Вопросы не должны повторяться.",
    }),
});

const idSchema = z.coerce.number().int().positive();

function presentQuestion(row, withAnswer) {
  return {
    id: Number(row.id),
    topic: row.topic,
    question: row.question,
    options: row.options,
    ...(withAnswer
      ? { correctIndex: row.correct_index, explanation: row.explanation, isActive: row.is_active }
      : {}),
  };
}

function validationError(res, result, message) {
  return res.status(400).json({ message, errors: result.error.flatten().fieldErrors });
}

router.use(authenticateToken, allowRoles("ADMIN", "USER"));

// Случайный набор активных вопросов без правильных ответов.
router.get("/questions", async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 20);
    const { rows } = await pool.query(
      `SELECT id, topic, question, options FROM quiz_questions
       WHERE is_active = TRUE ORDER BY random() LIMIT $1`,
      [limit]
    );
    res.json({ questions: rows.map((row) => presentQuestion(row, false)) });
  } catch (error) { next(error); }
});

// Все вопросы с правильными ответами — для управления.
router.get("/questions/manage", allowRoles("ADMIN"), async (req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT * FROM quiz_questions ORDER BY id`);
    res.json({ questions: rows.map((row) => presentQuestion(row, true)) });
  } catch (error) { next(error); }
});

router.post("/questions", allowRoles("ADMIN"), async (req, res, next) => {
  const parsed = questionSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed, "Проверьте вопрос и варианты ответа.");
  try {
    const q = parsed.data;
    const { rows } = await pool.query(
      `INSERT INTO quiz_questions (topic, question, options, correct_index, explanation, is_active)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [q.topic, q.question, q.options, q.correctIndex, q.explanation, q.isActive]
    );
    res.status(201).json({ message: "Вопрос добавлен", question: presentQuestion(rows[0], true) });
  } catch (error) { next(error); }
});

router.put("/questions/:id", allowRoles("ADMIN"), async (req, res, next) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) return res.status(404).json({ message: "Вопрос не найден." });
  const parsed = questionSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed, "Проверьте вопрос и варианты ответа.");
  try {
    const q = parsed.data;
    const { rows } = await pool.query(
      `UPDATE quiz_questions
       SET topic = $1, question = $2, options = $3, correct_index = $4, explanation = $5,
           is_active = $6, updated_at = NOW()
       WHERE id = $7 RETURNING *`,
      [q.topic, q.question, q.options, q.correctIndex, q.explanation, q.isActive, id.data]
    );
    if (!rows[0]) return res.status(404).json({ message: "Вопрос не найден." });
    res.json({ message: "Вопрос обновлён", question: presentQuestion(rows[0], true) });
  } catch (error) { next(error); }
});

router.delete("/questions/:id", allowRoles("ADMIN"), async (req, res, next) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) return res.status(404).json({ message: "Вопрос не найден." });
  try {
    const { rowCount } = await pool.query(`DELETE FROM quiz_questions WHERE id = $1`, [id.data]);
    if (!rowCount) return res.status(404).json({ message: "Вопрос не найден." });
    res.json({ message: "Вопрос удалён" });
  } catch (error) { next(error); }
});

// Проверка ответов на сервере и сохранение попытки.
router.post("/attempts", async (req, res, next) => {
  const parsed = attemptSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed, "Ответы не прошли проверку.");
  try {
    const answers = parsed.data.answers;
    const { rows } = await pool.query(
      `SELECT * FROM quiz_questions WHERE id = ANY($1::bigint[])`,
      [answers.map((answer) => answer.questionId)]
    );
    const byId = new Map(rows.map((row) => [Number(row.id), row]));
    if (byId.size !== answers.length) {
      return res.status(400).json({ message: "Некоторые вопросы не найдены. Начните викторину заново." });
    }

    const results = answers.map(({ questionId, optionIndex }) => {
      const row = byId.get(questionId);
      if (optionIndex >= row.options.length) {
        throw Object.assign(new Error("invalid option"), { status: 400 });
      }
      return {
        questionId,
        topic: row.topic,
        question: row.question,
        options: row.options,
        selectedIndex: optionIndex,
        correctIndex: row.correct_index,
        isCorrect: optionIndex === row.correct_index,
        explanation: row.explanation,
      };
    });
    const score = results.filter((result) => result.isCorrect).length;

    const inserted = await pool.query(
      `INSERT INTO quiz_attempts (user_id, score, total, answers)
       VALUES ($1, $2, $3, $4) RETURNING id, score, total, created_at`,
      [req.user.id, score, results.length, JSON.stringify(results)]
    );
    res.status(201).json({ attempt: inserted.rows[0], results });
  } catch (error) {
    if (error.status === 400) return res.status(400).json({ message: "Выбран несуществующий вариант ответа." });
    next(error);
  }
});

// История попыток текущего пользователя.
router.get("/attempts/me", async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, score, total, created_at FROM quiz_attempts
       WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10`,
      [req.user.id]
    );
    res.json({ attempts: rows });
  } catch (error) { next(error); }
});

// Результаты всех пользователей — для администратора.
router.get("/attempts", allowRoles("ADMIN"), async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT a.id, a.score, a.total, a.created_at, u.name, u.email
       FROM quiz_attempts a JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC LIMIT 50`
    );
    res.json({ attempts: rows });
  } catch (error) { next(error); }
});

export default router;
