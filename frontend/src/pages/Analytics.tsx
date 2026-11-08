import { useEffect, useMemo, useState } from "react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Download } from "lucide-react";

type Metric = "temperature" | "humidity";
type Reading = { time: string; temperature: number | null; humidity: number | null };

async function fetchReadings(): Promise<Reading[]> {
  const response = await fetch("http://localhost:3000/api/monitoring/readings", { credentials: "include" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Не удалось загрузить аналитику.");
  return data.readings.map((row: { recorded_at: string; temperature: number | null; humidity: number | null }) => ({
    time: new Date(row.recorded_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    temperature: row.temperature === null ? null : Number(row.temperature),
    humidity: row.humidity === null ? null : Number(row.humidity),
  }));
}

export default function Analytics({ role }: { role: "ADMIN" | "USER" }) {
  const [metric, setMetric] = useState<Metric>("temperature");
  const [readings, setReadings] = useState<Reading[]>([]);
  const [error, setError] = useState("");
  const isTemperature = metric === "temperature";
  const isAdmin = role === "ADMIN";

  useEffect(() => {
    let active = true;
    const refresh = () => {
      fetchReadings()
        .then((data) => { if (active) setReadings(data); })
        .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Ошибка соединения с сервером."); });
    };
    refresh();
    const timer = window.setInterval(refresh, 5_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const values = useMemo(() => readings.map((row) => row[metric]).filter((value): value is number => value !== null), [readings, metric]);
  const average = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

  function exportReport() {
    const title = isTemperature ? "Температура воздуха" : "Влажность воздуха";
    const unit = isTemperature ? "°C" : "%";
    const rows = [["Время", title], ...readings.filter((row) => row[metric] !== null).map((row) => [row.time, String(row[metric])]), [], ["Среднее значение", average === null ? "Нет данных" : `${average.toFixed(1)} ${unit}`], ["Количество измерений", String(values.length)]];
    const blob = new Blob(["\uFEFF" + rows.map((row) => row.join(";")).join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = `greenhouse-analytics-${metric}.csv`; link.click(); URL.revokeObjectURL(url);
  }

  return (
    <div className="dashboard-page">
      <div className="page-heading"><div><span className="eyebrow">АНАЛИЗ ДАННЫХ</span><h1>Аналитика</h1><p>Изменение показателей по измерениям из PostgreSQL.</p></div>{isAdmin && <button className="primary-button" onClick={exportReport} disabled={!readings.length}><Download size={18} />Экспорт отчёта</button>}</div>
      {error && <p className="form-error">{error}</p>}
      <section className="panel analytics-panel">
        <div className="panel-heading"><div><h2>{isTemperature ? "Температура воздуха" : "Влажность воздуха"}</h2><p>Последние 24 часа</p></div><select value={metric} onChange={(event) => setMetric(event.target.value as Metric)} aria-label="Выбрать показатель"><option value="temperature">Температура</option><option value="humidity">Влажность</option></select></div>
        {readings.length === 0 ? <p className="empty-state">Ожидаются показания симулятора датчиков.</p> : <div className="analytics-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={readings}><defs><linearGradient id="metricFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#65966a" stopOpacity={0.3} /><stop offset="100%" stopColor="#65966a" stopOpacity={0.02} /></linearGradient></defs><CartesianGrid strokeDasharray="4 4" stroke="#e8ede5" /><XAxis dataKey="time" /><YAxis /><Tooltip /><Area type="monotone" dataKey={metric} name={isTemperature ? "Температура, °C" : "Влажность, %"} stroke="#315d3b" strokeWidth={3} fill="url(#metricFill)" connectNulls /></AreaChart></ResponsiveContainer></div>}
      </section>
      <div className="analytics-info-grid"><article className="overview-card"><span>Среднее значение</span><strong>{average === null ? "—" : `${average.toFixed(1)}${isTemperature ? " °C" : " %"}`}</strong><small>За последние 24 часа</small></article><article className="overview-card"><span>Количество измерений</span><strong>{values.length}</strong><small>Точки на графике</small></article></div>
      <p className="muted-note">{isAdmin ? "Администратор может экспортировать данные измерений в CSV." : "Показаны измерения симулятора, сохранённые в PostgreSQL."}</p>
    </div>
  );
}
