import { Router } from "express";
import { z } from "zod";

import { authenticateToken } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";
import { pool } from "../db/pool.js";

const router = Router();

const greenhouseSchema = z.object({
  name: z.string().trim().min(2).max(100),
  crop: z.string().trim().min(2).max(100),
  area: z.coerce.number().positive().max(100000),
});

// GET: просмотр теплиц доступен ADMIN и USER
router.get(
  "/",
  authenticateToken,
  allowRoles("ADMIN", "USER"),
  async (req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT id, name, crop, area
         FROM greenhouses
         ORDER BY id`
      );

      res.json({
        message: "Список теплиц",
        greenhouses: result.rows,
      });
    } catch (error) {
      next(error);
    }
  }
);

// POST: добавление доступно только ADMIN
router.post(
  "/",
  authenticateToken,
  allowRoles("ADMIN"),
  async (req, res, next) => {
    try {
      const validation = greenhouseSchema.safeParse(req.body);

      if (!validation.success) {
        return res.status(400).json({
          message: "Некорректные данные теплицы",
          errors: validation.error.flatten().fieldErrors,
        });
      }

      const greenhouse = {
        id: crypto.randomUUID(),
        ...validation.data,
      };

      const result = await pool.query(
        `INSERT INTO greenhouses (id, name, crop, area)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, crop, area`,
        [greenhouse.id, greenhouse.name, greenhouse.crop, greenhouse.area]
      );

      res.status(201).json({
        message: "Теплица добавлена",
        greenhouse: result.rows[0],
      });
    } catch (error) {
      next(error);
    }
  }
);

// DELETE: удаление доступно только ADMIN
router.delete(
  "/:id",
  authenticateToken,
  allowRoles("ADMIN"),
  async (req, res, next) => {
    try {
      const result = await pool.query(
        `DELETE FROM greenhouses
         WHERE id = $1
         RETURNING id`,
        [req.params.id]
      );

      if (result.rowCount === 0) {
        return res.status(404).json({
          message: "Теплица не найдена",
        });
      }

      res.json({
        message: "Теплица удалена",
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
