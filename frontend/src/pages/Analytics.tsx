
import { useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Download } from "lucide-react";

import { mockReadings } from "../data/mockData";

type AnalyticsProps = {
  role: "ADMIN" | "USER";
};

type Metric = "temperature" | "humidity";

export default function Analytics({ role }: AnalyticsProps) {
  const [metric, setMetric] = useState<Metric>("temperature");

  const isTemperature = metric === "temperature";
  const isAdmin = role === "ADMIN";

  const average =
    mockReadings.reduce((sum, item) => sum + item[metric], 0) /
    mockReadings.length;

  // Экспорт аналитики в CSV
  function exportReport() {
    const title = isTemperature
      ? "Температура воздуха"
      : "Влажность воздуха";

    const unit = isTemperature ? "°C" : "%";

    const rows = [
      ["Время", title],
      ...mockReadings.map((item) => [
        item.time,
        String(item[metric]),
      ]),
      [],
      ["Среднее значение", `${average.toFixed(1)} ${unit}`],
      ["Количество измерений", String(mockReadings.length)],
    ];

    const csvContent =
      "\uFEFF" +
      rows.map((row) => row.join(";")).join("\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `greenhouse-analytics-${metric}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">АНАЛИЗ ДАННЫХ</span>
          <h1>Аналитика</h1>
          <p>Изменение показателей микроклимата.</p>
        </div>

        {isAdmin && (
          <button
            className="primary-button"
            onClick={exportReport}
          >
            <Download size={18} />
            Экспорт отчёта
          </button>
        )}
      </div>

      <section className="panel analytics-panel">
        <div className="panel-heading">
          <div>
            <h2>
              {isTemperature
                ? "Температура воздуха"
                : "Влажность воздуха"}
            </h2>
            <p>Демонстрационные измерения за день</p>
          </div>

          <select
            value={metric}
            onChange={(event) =>
              setMetric(event.target.value as Metric)
            }
            aria-label="Выбрать показатель"
          >
            <option value="temperature">Температура</option>
            <option value="humidity">Влажность</option>
          </select>
        </div>

        <div className="analytics-chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={mockReadings}>
              <defs>
                <linearGradient
                  id="metricFill"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="#65966a"
                    stopOpacity={0.3}
                  />
                  <stop
                    offset="100%"
                    stopColor="#65966a"
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>

              <CartesianGrid
                strokeDasharray="4 4"
                stroke="#e8ede5"
              />

              <XAxis dataKey="time" />
              <YAxis />
              <Tooltip />

              <Area
                type="monotone"
                dataKey={metric}
                name={
                  isTemperature
                    ? "Температура, °C"
                    : "Влажность, %"
                }
                stroke="#315d3b"
                strokeWidth={3}
                fill="url(#metricFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="analytics-info-grid">
        <article className="overview-card">
          <span>Среднее значение</span>
          <strong>
            {average.toFixed(1)}
            {isTemperature ? " °C" : " %"}
          </strong>
          <small>За демонстрационный период</small>
        </article>

        <article className="overview-card">
          <span>Количество измерений</span>
          <strong>{mockReadings.length}</strong>
          <small>Точки на графике</small>
        </article>
      </div>

      <p className="muted-note">
        {isAdmin
          ? "Режим администратора: доступен просмотр и экспорт аналитических отчётов."
          : "Режим пользователя: доступен просмотр графиков и статистики."}
      </p>
    </div>
  );
}

