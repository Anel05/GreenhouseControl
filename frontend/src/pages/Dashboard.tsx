
import { mockMetrics } from "../data/mockData";
import MetricCard from "../components/MetricCard";
import SensorChart from "../components/SensorChart";
import AlertList from "../components/AlertList";
import { ArrowUpRight, Sprout, Activity, Droplets } from "lucide-react";

export default function Dashboard() {
  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">ОБЗОР СИСТЕМЫ</span>
          <h1>Панель управления</h1>
          <p>
            Основные показатели вашего тепличного комплекса.
          </p>
        </div>

        <span className="live-badge">
          <span className="status-dot" />
          Демонстрационные данные
        </span>
      </div>

      <div className="overview-grid">
        <article className="overview-card">
          <div className="overview-icon"><Sprout /></div>
          <span>Теплицы</span>
          <strong>2</strong>
          <small>Демонстрационные объекты</small>
        </article>

        <article className="overview-card">
          <div className="overview-icon"><Activity /></div>
          <span>Активные датчики</span>
          <strong>4</strong>
          <small>Все датчики доступны в примере</small>
        </article>

        <article className="overview-card">
          <div className="overview-icon"><Droplets /></div>
          <span>Расход воды</span>
          <strong>128 л</strong>
          <small>Тестовое значение за день</small>
        </article>
      </div>

      <div className="section-title-row">
        <div>
          <h2>Показатели микроклимата</h2>
          <p>Текущие демонстрационные значения</p>
        </div>
      </div>

      <section className="metrics-grid">
        {mockMetrics.map((metric) => (
          <MetricCard
            key={metric.id}
            title={metric.title}
            value={metric.value}
            unit={metric.unit}
            status={metric.status}
            icon={metric.icon}
          />
        ))}
      </section>

      <div className="dashboard-lower">
        <SensorChart />
        <AlertList />
      </div>

      <div className="dashboard-tip">
        <div>
          <strong>Совет по мониторингу</strong>
          <p>
            Регулярно проверяйте показания датчиков и
            состояние оборудования.
          </p>
        </div>
        <ArrowUpRight size={22} />
      </div>
    </div>
  );
}
