import jwt from "jsonwebtoken";
import { pool } from "../db/pool.js";

export async function authenticateToken(req, res, next) {
  try {
    // Получаем JWT из HttpOnly cookie
    const token = req.cookies?.token;

    if (!token) {
      return res.status(401).json({
        message: "Необходима авторизация",
      });
    }

    // Проверяем подпись и срок действия JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Проверяем, что пользователь существует
    const result = await pool.query(
      `SELECT id, name, email, role
       FROM users
       WHERE id = $1`,
      [decoded.sub]
    );
    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({
        message: "Пользователь не найден",
      });
    }

    // Сохраняем сведения о пользователе для следующих обработчиков
    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      return res.status(401).json({
        message: "Недействительный или просроченный токен",
      });
    }

    next(error);
  }
}
