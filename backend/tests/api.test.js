// Интеграционные тесты REST API GreenhouseControl.
// Требуют запущенный backend (npm run dev) и PostgreSQL с применёнными миграциями.
// Запуск: node --test tests/api.test.js  (переменные PG* берутся из backend/.env)
import "dotenv/config";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { isOutOfRange } from "../src/services/sensorSimulator.js";

const API = process.env.TEST_API_URL || "http://localhost:3000/api";
const db = new pg.Pool();
const stamp = Date.now();
const userEmail = `test.user.${stamp}@example.com`;
const adminEmail = `test.admin.${stamp}@example.com`;
const password = "Test-password-123";
const ctx = {};

after(async () => {
  if (ctx.greenhouseId) await db.query("DELETE FROM greenhouses WHERE id = $1", [ctx.greenhouseId]);
  await db.query("DELETE FROM users WHERE email IN ($1, $2)", [userEmail, adminEmail]);
  await db.end();
});

async function call(method, path, { body, cookie } = {}) {
  const response = await fetch(API + path, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: response.status, data, setCookie: response.headers.get("set-cookie") || "" };
}
const tokenCookie = (setCookie) => setCookie.split(";")[0];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const thresholds = { temperatureMin: 18, temperatureMax: 30, humidityMin: 45, humidityMax: 75, co2Min: 400, co2Max: 1200, soilMin: 40, soilMax: 75 };

test("ТС-01 Сервер отвечает на /api/health", async () => {
  const r = await call("GET", "/health");
  assert.equal(r.status, 200);
  assert.equal(r.data.status, "OK");
});

test("ТС-02 Регистрация с коротким паролем отклоняется", async () => {
  const r = await call("POST", "/auth/register", { body: { name: "Тест", email: userEmail, password: "123" } });
  assert.equal(r.status, 400);
});

test("ТС-03 Регистрация: роль USER, токен в HttpOnly cookie", async () => {
  const r = await call("POST", "/auth/register", { body: { name: "Тестовый пользователь", email: userEmail, password } });
  assert.equal(r.status, 201);
  assert.equal(r.data.user.role, "USER");
  assert.match(r.setCookie, /HttpOnly/i);
  assert.equal(JSON.stringify(r.data).includes("password"), false, "хеш пароля не возвращается");
});

test("ТС-04 Повторная регистрация того же email в другом регистре отклоняется", async () => {
  const r = await call("POST", "/auth/register", { body: { name: "Дубликат", email: userEmail.toUpperCase(), password } });
  assert.equal(r.status, 409);
});

test("ТС-05 Пароль хранится в виде bcrypt-хеша", async () => {
  const { rows } = await db.query("SELECT password_hash FROM users WHERE email = $1", [userEmail]);
  assert.match(rows[0].password_hash, /^\$2[aby]\$12\$/);
});

test("ТС-06 Вход с неверным паролем отклоняется", async () => {
  const r = await call("POST", "/auth/login", { body: { email: userEmail, password: "wrong-password" } });
  assert.equal(r.status, 401);
});

test("ТС-07 Вход с верными данными и /auth/me", async () => {
  const login = await call("POST", "/auth/login", { body: { email: userEmail, password } });
  assert.equal(login.status, 200);
  ctx.user = tokenCookie(login.setCookie);
  const me = await call("GET", "/auth/me", { cookie: ctx.user });
  assert.equal(me.status, 200);
  assert.equal(me.data.user.email, userEmail);
});

test("ТС-08 Защищённые маршруты без входа возвращают 401", async () => {
  for (const path of ["/auth/me", "/greenhouses", "/monitoring/sensors", "/monitoring/summary"]) {
    assert.equal((await call("GET", path)).status, 401, path);
  }
  assert.equal((await call("POST", "/ai/chat", { body: { message: "Привет" } })).status, 401);
});

test("ТС-09 USER просматривает данные, но не может их изменять (403)", async () => {
  assert.equal((await call("GET", "/greenhouses", { cookie: ctx.user })).status, 200);
  assert.equal((await call("GET", "/monitoring/summary", { cookie: ctx.user })).status, 200);
  const create = await call("POST", "/greenhouses", { cookie: ctx.user, body: { name: "Чужая", crop: "Томаты", area: 10, thresholds } });
  assert.equal(create.status, 403);
});

test("ТС-10 ADMIN создаёт теплицу: пороги и 4 датчика в одной транзакции", async () => {
  await call("POST", "/auth/register", { body: { name: "Тестовый админ", email: adminEmail, password } });
  await db.query("UPDATE users SET role = 'ADMIN' WHERE email = $1", [adminEmail]);
  const login = await call("POST", "/auth/login", { body: { email: adminEmail, password } });
  ctx.admin = tokenCookie(login.setCookie);
  const r = await call("POST", "/greenhouses", { cookie: ctx.admin, body: { name: `Тестовая теплица ${stamp}`, crop: "Томаты", area: 120, thresholds } });
  assert.equal(r.status, 201);
  ctx.greenhouseId = r.data.greenhouse.id;
  assert.equal(r.data.greenhouse.thresholds.temperatureMax, 30);
  const { rows } = await db.query("SELECT metric FROM sensors WHERE greenhouse_id = $1 ORDER BY metric", [ctx.greenhouseId]);
  assert.deepEqual(rows.map((row) => row.metric), ["co2", "humidity", "soil", "temperature"]);
});

test("ТС-11 Некорректные пороги (минимум ≥ максимума) отклоняются", async () => {
  const r = await call("POST", "/greenhouses", { cookie: ctx.admin, body: { name: "Ошибка", crop: "Томаты", area: 10, thresholds: { ...thresholds, temperatureMin: 35 } } });
  assert.equal(r.status, 400);
});

test("ТС-12 ADMIN редактирует теплицу", async () => {
  const r = await call("PUT", `/greenhouses/${ctx.greenhouseId}`, { cookie: ctx.admin, body: { name: `Тестовая теплица ${stamp}`, crop: "Огурцы", area: 150, thresholds: { ...thresholds, humidityMin: 60, humidityMax: 85 } } });
  assert.equal(r.status, 200);
  const { rows } = await db.query("SELECT g.crop, g.area, t.humidity_min FROM greenhouses g JOIN greenhouse_thresholds t ON t.greenhouse_id = g.id WHERE g.id = $1", [ctx.greenhouseId]);
  assert.equal(rows[0].crop, "Огурцы");
  assert.equal(Number(rows[0].area), 150);
  assert.equal(Number(rows[0].humidity_min), 60);
});

test("ТС-13 Симулятор записывает показания новых датчиков в PostgreSQL", async () => {
  let count = 0;
  for (let i = 0; i < 15 && count === 0; i += 1) {
    await sleep(1000);
    const { rows } = await db.query("SELECT COUNT(*)::int AS n FROM sensor_readings r JOIN sensors s ON s.id = r.sensor_id WHERE s.greenhouse_id = $1", [ctx.greenhouseId]);
    count = rows[0].n;
  }
  assert.ok(count > 0, "показания не появились");
});

test("ТС-14 Отключённый датчик не получает новых показаний, включённый — снова получает", async () => {
  const sensors = await call("GET", "/monitoring/sensors", { cookie: ctx.admin });
  const sensor = sensors.data.sensors.find((item) => item.id === `${ctx.greenhouseId}:temperature`);
  assert.ok(sensor, "датчик температуры найден");
  assert.equal((await call("PATCH", `/monitoring/sensors/${sensor.id}`, { cookie: ctx.user, body: { enabled: false } })).status, 403);
  assert.equal((await call("PATCH", `/monitoring/sensors/${sensor.id}`, { cookie: ctx.admin, body: { enabled: false } })).status, 200);
  const countReadings = async () => (await db.query("SELECT COUNT(*)::int AS n FROM sensor_readings WHERE sensor_id = $1", [sensor.id])).rows[0].n;
  await sleep(1500);
  const before = await countReadings();
  await sleep(11000);
  assert.equal(await countReadings(), before, "показания поступали при отключённом датчике");
  assert.equal((await call("PATCH", `/monitoring/sensors/${sensor.id}`, { cookie: ctx.admin, body: { enabled: true } })).status, 200);
  await sleep(11000);
  assert.ok((await countReadings()) > before, "после включения показания не возобновились");
});

test("ТС-15 Проверка выхода за диапазон (isOutOfRange)", () => {
  const range = { temperature: { min: 18, max: 28 } };
  assert.equal(isOutOfRange("temperature", 22, range), false);
  assert.equal(isOutOfRange("temperature", 17.9, range), true);
  assert.equal(isOutOfRange("temperature", 28.5, range), true);
  assert.equal(isOutOfRange("temperature", 18, range), false);
});

test("ТС-16 Симулятор создаёт предупреждение при отклонении", { timeout: 120000 }, async () => {
  let alert;
  for (let i = 0; i < 100 && !alert; i += 1) {
    const { rows } = await db.query("SELECT a.* FROM alerts a JOIN sensors s ON s.id = a.sensor_id WHERE s.greenhouse_id = $1 ORDER BY a.id LIMIT 1", [ctx.greenhouseId]);
    alert = rows[0];
    if (!alert) await sleep(1000);
  }
  assert.ok(alert, "предупреждение не создано");
  assert.match(alert.description, /допустимый диапазон/);
  ctx.alertId = alert.id;
});

test("ТС-17 Предупреждение: отметка о просмотре и удаление только ADMIN", async () => {
  assert.equal((await call("PATCH", `/monitoring/alerts/${ctx.alertId}/read`, { cookie: ctx.user })).status, 200);
  const { rows } = await db.query("SELECT is_read FROM alerts WHERE id = $1", [ctx.alertId]);
  assert.equal(rows[0].is_read, true);
  assert.equal((await call("DELETE", `/monitoring/alerts/${ctx.alertId}`, { cookie: ctx.user })).status, 403);
  assert.equal((await call("DELETE", `/monitoring/alerts/${ctx.alertId}`, { cookie: ctx.admin })).status, 200);
});

test("ТС-18 История измерений и проверка параметров", async () => {
  const r = await call("GET", "/monitoring/readings", { cookie: ctx.user });
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.data.readings) && r.data.readings.length > 0);
  assert.equal((await call("GET", "/monitoring/readings?metric=pressure", { cookie: ctx.user })).status, 400);
});

test("ТС-19 AI-чат: проверка сообщения и ответ без настроенного ключа", async () => {
  assert.equal((await call("POST", "/ai/chat", { cookie: ctx.user, body: { message: "   " } })).status, 400);
  const r = await call("POST", "/ai/chat", { cookie: ctx.user, body: { message: "Проанализируй состояние теплиц" } });
  if (process.env.OPENAI_API_KEY) {
    assert.ok([200, 502, 503].includes(r.status));
  } else {
    assert.equal(r.status, 503);
    assert.equal(typeof r.data.message, "string");
  }
});

test("ТС-20 Викторина: USER получает случайные вопросы без правильных ответов", async () => {
  const r = await call("GET", "/quiz/questions?limit=5", { cookie: ctx.user });
  assert.equal(r.status, 200);
  assert.equal(r.data.questions.length, 5);
  for (const question of r.data.questions) {
    assert.equal("correctIndex" in question, false, "правильный ответ не передаётся клиенту");
    assert.ok(question.options.length >= 2);
  }
});

test("ТС-21 Викторина: USER не может управлять вопросами (403)", async () => {
  assert.equal((await call("GET", "/quiz/questions/manage", { cookie: ctx.user })).status, 403);
  const r = await call("POST", "/quiz/questions", { cookie: ctx.user, body: { topic: "Тест", question: "Вопрос пользователя?", options: ["Да", "Нет"], correctIndex: 0 } });
  assert.equal(r.status, 403);
  assert.equal((await call("GET", "/quiz/attempts", { cookie: ctx.user })).status, 403);
});

test("ТС-22 Викторина: ADMIN добавляет, проверяет, изменяет и удаляет вопрос", async () => {
  const base = { topic: "Тестовая тема", question: `Тестовый вопрос ${stamp}?`, options: ["Первый", "Второй", "Третий"], correctIndex: 1, explanation: "Пояснение" };
  assert.equal((await call("POST", "/quiz/questions", { cookie: ctx.admin, body: { ...base, correctIndex: 5 } })).status, 400);
  assert.equal((await call("POST", "/quiz/questions", { cookie: ctx.admin, body: { ...base, options: ["Да", "да"] } })).status, 400);
  const created = await call("POST", "/quiz/questions", { cookie: ctx.admin, body: base });
  assert.equal(created.status, 201);
  const id = created.data.question.id;
  const updated = await call("PUT", `/quiz/questions/${id}`, { cookie: ctx.admin, body: { ...base, correctIndex: 2, isActive: false } });
  assert.equal(updated.status, 200);
  const { rows } = await db.query("SELECT correct_index, is_active FROM quiz_questions WHERE id = $1", [id]);
  assert.deepEqual(rows[0], { correct_index: 2, is_active: false });
  const managed = await call("GET", "/quiz/questions/manage", { cookie: ctx.admin });
  assert.ok(managed.data.questions.some((question) => question.id === id && question.correctIndex === 2));
  assert.equal((await call("DELETE", `/quiz/questions/${id}`, { cookie: ctx.admin })).status, 200);
  assert.equal((await call("DELETE", `/quiz/questions/${id}`, { cookie: ctx.admin })).status, 404);
});

test("ТС-23 Викторина: сервер проверяет ответы и сохраняет попытку", async () => {
  const { rows } = await db.query("SELECT id, correct_index, array_length(options, 1) AS n FROM quiz_questions WHERE is_active ORDER BY id LIMIT 4");
  const answers = rows.map((row, i) => ({ questionId: Number(row.id), optionIndex: i < 3 ? row.correct_index : (row.correct_index + 1) % row.n }));
  assert.equal((await call("POST", "/quiz/attempts", { cookie: ctx.user, body: { answers: [{ questionId: answers[0].questionId, optionIndex: 99 }] } })).status, 400);
  assert.equal((await call("POST", "/quiz/attempts", { cookie: ctx.user, body: { answers: [answers[0], answers[0]] } })).status, 400);
  const r = await call("POST", "/quiz/attempts", { cookie: ctx.user, body: { answers } });
  assert.equal(r.status, 201);
  assert.equal(r.data.attempt.score, 3);
  assert.equal(r.data.attempt.total, 4);
  assert.equal(r.data.results.filter((item) => !item.isCorrect).length, 1);
  const me = await call("GET", "/quiz/attempts/me", { cookie: ctx.user });
  assert.equal(me.data.attempts[0].score, 3);
});

test("ТС-24 Викторина: ADMIN видит результаты всех пользователей", async () => {
  const r = await call("GET", "/quiz/attempts", { cookie: ctx.admin });
  assert.equal(r.status, 200);
  assert.ok(r.data.attempts.some((attempt) => attempt.email === userEmail && attempt.score === 3));
});

test("ТС-25 Удаление теплицы каскадно удаляет датчики и показания", async () => {
  assert.equal((await call("DELETE", `/greenhouses/${ctx.greenhouseId}`, { cookie: ctx.user })).status, 403);
  assert.equal((await call("DELETE", `/greenhouses/${ctx.greenhouseId}`, { cookie: ctx.admin })).status, 200);
  const { rows } = await db.query("SELECT (SELECT COUNT(*) FROM sensors WHERE greenhouse_id = $1)::int AS sensors, (SELECT COUNT(*) FROM greenhouse_thresholds WHERE greenhouse_id = $1)::int AS thresholds", [ctx.greenhouseId]);
  assert.deepEqual(rows[0], { sensors: 0, thresholds: 0 });
  ctx.greenhouseId = null;
});

test("ТС-26 Выход из системы и неизвестный маршрут", async () => {
  const r = await call("POST", "/auth/logout", { cookie: ctx.user });
  assert.equal(r.status, 200);
  assert.match(r.setCookie, /token=;|Expires=Thu, 01 Jan 1970/i);
  assert.equal((await call("GET", "/unknown-route")).status, 404);
});
