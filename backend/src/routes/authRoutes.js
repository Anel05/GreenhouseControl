import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { authenticateToken } from "../middleware/authMiddleware.js";
import { pool } from "../db/pool.js";

const router = Router();

const registrationSchema = z.object({
  name: z.string().trim().min(2, "Имя должно содержать минимум 2 символа").max(50),
  email: z.string().trim().email("Некорректный email").max(254),
  password: z.string().min(8, "Пароль должен содержать минимум 8 символов").max(72),
});

const loginSchema = z.object({
  email: z.string().trim().email("Некорректный email"),
  password: z.string().min(1, "Введите пароль").max(72),
});

function createToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
}

function setTokenCookie(res, token) {
  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 1000,
    path: "/",
  });
}

// Регистрация
router.post("/register", async (req, res, next) => {
  try {
    const validation = registrationSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        message: "Ошибка проверки данных",
        errors: validation.error.flatten().fieldErrors,
      });
    }

    const { name, email, password } = validation.data;
    const normalizedEmail = email.toLowerCase();

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = {
      id: crypto.randomUUID(),
      name,
      email: normalizedEmail,
      passwordHash: hashedPassword,
      role: "USER",
      createdAt: new Date().toISOString(),
    };

    try {
      await pool.query(
        `INSERT INTO users (id, name, email, password_hash, role)
         VALUES ($1, $2, $3, $4, $5)`,
        [user.id, user.name, user.email, user.passwordHash, user.role]
      );
    } catch (error) {
      if (error.code === "23505") {
        return res.status(409).json({
          message: "Пользователь с таким email уже зарегистрирован",
        });
      }

      throw error;
    }

    // Создаём JWT после успешной регистрации
    const token = createToken(user);
    setTokenCookie(res, token);

    return res.status(201).json({
      message: "Регистрация успешна",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Авторизация
router.post("/login", async (req, res, next) => {
  try {
    const validation = loginSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        message: "Проверьте email и пароль",
      });
    }

    const { email, password } = validation.data;
    const result = await pool.query(
      `SELECT id, name, email, password_hash, role
       FROM users
       WHERE lower(email) = $1`,
      [email.toLowerCase()]
    );
    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({
        message: "Неверный email или пароль",
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: "Неверный email или пароль",
      });
    }

    const token = createToken(user);
    setTokenCookie(res, token);

    return res.status(200).json({
      message: "Авторизация успешна",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Выход
router.post("/logout", (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });

  res.json({ message: "Выход выполнен" });
});

// Получение информации о текущем пользователе
router.get("/me", authenticateToken, (req, res) => {
  res.json({
    user: req.user,
  });
});

export default router;
