import jwt from "jsonwebtoken";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const usersFile = path.resolve(__dirname, "../../data/users.json");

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
    const content = await fs.readFile(usersFile, "utf-8");
    const users = JSON.parse(content);

    const user = users.find((item) => item.id === decoded.sub);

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
