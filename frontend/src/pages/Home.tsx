
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Leaf,
  Activity,
  Droplets,
  ChartNoAxesCombined,
} from "lucide-react";

export default function Home() {
  return (
    <main className="home-page">
      <header className="home-header">
        <Link to="/" className="home-brand">
          <Leaf size={26} />
          <span>GREENHOUSE CONTROL</span>
        </Link>

        <nav className="home-nav">
          <a href="#features">Возможности</a>
          <Link to="/login" className="home-login">
            Войти
          </Link>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-content">
          <span className="eyebrow">
            SMART AGRICULTURE · СИСТЕМА МОНИТОРИНГА
          </span>

          <h1>
            Умная теплица.
            <br />
            <span>Контроль каждого</span>
            <br />
            показателя.
          </h1>

          <p>
            Единая платформа для мониторинга микроклимата,
            контроля ресурсов и анализа состояния тепличного
            комплекса.
          </p>

          <div className="hero-actions">
            <Link to="/login" className="primary-button">
              Открыть систему <ArrowRight size={18} />
            </Link>

            <a href="#features" className="secondary-button">
              Возможности
            </a>
          </div>

          <div className="hero-note">
            <span className="status-dot" />
            Мониторинг температуры, влажности и ресурсов
          </div>
        </div>

        <div className="hero-visual">
          <div className="visual-glow" />

          <div className="visual-card">
            <div className="visual-top">
              <div>
                <span className="visual-caption">ТЕМПЕРАТУРА</span>
                <h2>24.5°C</h2>
              </div>

              <div className="visual-icon">
                <Leaf size={26} />
              </div>
            </div>

            <div className="visual-chart">
              {[38, 48, 42, 60, 52, 74, 63, 83, 70, 88, 76, 94].map(
                (height, index) => (
                  <div
                    key={index}
                    style={{ height: `${height}%` }}
                  />
                )
              )}
            </div>

            <div className="visual-footer">
              <span>Состояние теплицы</span>
              <strong>В норме</strong>
            </div>
          </div>

          <div className="floating-label">
            <Activity size={18} />
            Данные системы
          </div>
        </div>
      </section>

      <section className="features-section" id="features">
        <div className="section-heading">
          <span className="eyebrow">ВОЗМОЖНОСТИ</span>
          <h2>Всё необходимое для контроля</h2>
          <p>
            Основные инструменты мониторинга тепличного комплекса
            в одном интерфейсе.
          </p>
        </div>

        <div className="features-grid">
          <article className="feature-card">
            <div className="feature-icon">
              <Activity />
            </div>
            <h3>Мониторинг</h3>
            <p>
              Контроль температуры, влажности воздуха, CO₂
              и влажности почвы.
            </p>
          </article>

          <article className="feature-card">
            <div className="feature-icon">
              <Droplets />
            </div>
            <h3>Управление ресурсами</h3>
            <p>
              Учёт расхода воды и электроэнергии, расчёт
              затрат на содержание теплицы.
            </p>
          </article>

          <article className="feature-card">
            <div className="feature-icon">
              <ChartNoAxesCombined />
            </div>
            <h3>Аналитика</h3>
            <p>
              Графики показателей, история измерений
              и предупреждения о возможных отклонениях.
            </p>
          </article>
        </div>
      </section>

      <footer className="home-footer">
        GREENHOUSE CONTROL DASHBOARD · 2026
      </footer>
    </main>
  );
}
