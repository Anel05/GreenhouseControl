import { Router } from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

import { authenticateToken } from "../middleware/authMiddleware.js";
import { allowRoles } from "../middleware/roleMiddleware.js";

const router = Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const greenhousesFile = path.resolve(
  __dirname,
  "../../data/greenhouses.json"
);

const greenhouseSchema = z.object({
  name: z.string().trim().min(2).max(100),
  crop: z.string().trim().min(2).max(100),
  area: z.coerce.number().positive().max(100000),
});

async function readGreenhouses() {
  const content = await fs.readFile(greenhousesFile, "utf-8");
  return JSON.parse(content);
}

async function saveGreenhouses(greenhouses) {
  await fs.writeFile(
    greenhousesFile,
    JSON.stringify(greenhouses, null, 2)
  );
}

// GET: просмотр теплиц доступен ADMIN и USER
router.get(
  "/",
  authenticateToken,
  allowRoles("ADMIN", "USER"),
  async (req, res, next) => {
    try {
      const greenhouses = await readGreenhouses();

      res.json({
        message: "Список теплиц",
        greenhouses,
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

      const greenhouses = await readGreenhouses();

      const greenhouse = {
        id: crypto.randomUUID(),
        ...validation.data,
      };

      greenhouses.push(greenhouse);
      await saveGreenhouses(greenhouses);

      res.status(201).json({
        message: "Теплица добавлена",
        greenhouse,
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
      const greenhouses = await readGreenhouses();

      const updatedGreenhouses = greenhouses.filter(
        (item) => item.id !== req.params.id
      );

      if (updatedGreenhouses.length === greenhouses.length) {
        return res.status(404).json({
          message: "Теплица не найдена",
        });
      }

      await saveGreenhouses(updatedGreenhouses);

      res.json({
        message: "Теплица удалена",
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
