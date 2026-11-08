import { useEffect, useState } from "react";
import MetricCard from "../components/MetricCard";
import SensorChart from "../components/SensorChart";
import AlertList from "../components/AlertList";
import { ArrowUpRight, Sprout, Activity, Bell } from "lucide-react";

type Metric = { id: string; title: string; value: number | null; unit: string; status: string; icon: string };
type Reading = { time: string; temperature: number | null; humidity: number | null };
type Alert = { id: number; title: string; description: string; time: string; level: string };
type Summary = {
  greenhouseCount: number;
  activeSensorCount: number;
  unreadAlertCount: number;
  metrics: Metric[];
  readings: Reading[];
  alerts: Alert[];
};

async function fetchSummary(): Promise<Summary> {
  const response = await fetch("http://localhost:3000/api/monitoring/summary", { credentials: "include" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Не удалось загрузить показатели.");
  return data;
}

export default function Dashboard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const refresh = () => {
      fetchSummary()
        .then((data) => { if (active) setSummary(data); })
        .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Ошибка соединения с сервером."); });
    };
    refresh();
    const timer = window.setInterval(refresh, 5_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div><span className="eyebrow">ОБЗОР СИСТЕМЫ</span><h1>Панель управления</h1><p>Показания сохраняются в PostgreSQL симулятором датчиков.</p></div>
        <span className="live-badge"><span className="status-dot" />Симуляция показаний</span>
      </div>

      {error && <p className="form-error">{error}</p>}
      {!summary && !error && <p>Загрузка данных мониторинга...</p>}

      {summary && <>
        <section className="greenhouse-banner">
          <div className="greenhouse-banner-copy">
            <span className="banner-eyebrow">GREENHOUSE · LIVE MONITORING</span>
            <h2>Здоровая среда для роста</h2>
            <p>Следите за микроклиматом и замечайте изменения вовремя.</p>
          </div>
          <span className="banner-status"><span className="status-dot" />Симулятор активен</span>
          <span className="banner-leaf banner-leaf-one">✳</span>
          <span className="banner-leaf banner-leaf-two">✳</span>
        </section>

        <div className="overview-grid">
          <article className="overview-card"><div className="overview-icon"><Sprout /></div><span>Теплицы</span><strong>{summary.greenhouseCount}</strong><small>Из базы данных</small></article>
          <article className="overview-card"><div className="overview-icon"><Activity /></div><span>Активные датчики</span><strong>{summary.activeSensorCount}</strong><small>Передают показания</small></article>
          <article className="overview-card"><div className="overview-icon"><Bell /></div><span>Непросмотренные предупреждения</span><strong>{summary.unreadAlertCount}</strong><small>Сформированы по порогам</small></article>
        </div>

        <div className="section-title-row"><div><h2>Показатели микроклимата</h2><p>Последние значения из PostgreSQL</p></div></div>
        <section className="metrics-grid">
          {summary.metrics.map((metric) => <MetricCard key={metric.id} {...metric} />)}
        </section>
        <div className="dashboard-lower">
          <SensorChart readings={summary.readings} />
          <AlertList alerts={summary.alerts} />
        </div>
        <div className="dashboard-tip"><div><strong>Демонстрационный режим</strong><p>Backend периодически создаёт тестовые показания.</p></div><ArrowUpRight size={22} /></div>
      </>}
    </div>
  );
}
