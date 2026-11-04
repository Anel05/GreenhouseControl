
import { useState } from "react";
import {
  Bell,
  CheckCircle2,
  Info,
  TriangleAlert,
  Plus,
  Trash2,
} from "lucide-react";

import { mockAlerts } from "../data/mockData";

type AlertsProps = {
  role: "ADMIN" | "USER";
};

type Alert = (typeof mockAlerts)[number];

export default function Alerts({ role }: AlertsProps) {
  const isAdmin = role === "ADMIN";

  const [alerts, setAlerts] = useState<Alert[]>(mockAlerts);
  const [readAlerts, setReadAlerts] = useState<number[]>([]);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [level, setLevel] = useState<"Внимание" | "Информация">(
    "Информация"
  );

  function markRead(id: number) {
    setReadAlerts((previous) =>
      previous.includes(id) ? previous : [...previous, id]
    );
  }

  function addAlert(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!title.trim() || !description.trim()) return;

    const newAlert = {
      id: Date.now(),
      title: title.trim(),
      description: description.trim(),
      level,
      time: new Date().toLocaleTimeString("ru-RU", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    } as Alert;

    setAlerts((previous) => [newAlert, ...previous]);
    setTitle("");
    setDescription("");
    setLevel("Информация");
    setShowForm(false);
  }

  function deleteAlert(id: number) {
    setAlerts((previous) =>
      previous.filter((alert) => alert.id !== id)
    );

    setReadAlerts((previous) =>
      previous.filter((alertId) => alertId !== id)
    );
  }

  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">СОБЫТИЯ СИСТЕМЫ</span>
          <h1>Предупреждения</h1>
          <p>
            Контроль событий и сообщений тепличного комплекса.
          </p>
        </div>

        {isAdmin && (
          <button
            className="primary-button"
            onClick={() => setShowForm((previous) => !previous)}
          >
            <Plus size={18} />
            Добавить предупреждение
          </button>
        )}
      </div>

      {isAdmin && showForm && (
        <form className="panel greenhouse-form" onSubmit={addAlert}>
          <h2>Новое предупреждение</h2>

          <label htmlFor="alert-title">Название</label>
          <input
            id="alert-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Например, Повышенная температура"
            required
          />

          <label htmlFor="alert-description">Описание</label>
          <textarea
            id="alert-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Введите описание события"
            rows={3}
            required
          />

          <label htmlFor="alert-level">Тип предупреждения</label>
          <select
            id="alert-level"
            value={level}
            onChange={(event) =>
              setLevel(event.target.value as "Внимание" | "Информация")
            }
          >
            <option value="Информация">Информация</option>
            <option value="Внимание">Внимание</option>
          </select>

          <button className="submit-button" type="submit">
            Сохранить предупреждение
          </button>
        </form>
      )}

      <div className="overview-card alerts-summary">
        <div className="overview-icon">
          <Bell />
        </div>
        <span>Не просмотрено</span>
        <strong>
          {alerts.filter((alert) => !readAlerts.includes(alert.id)).length}
        </strong>
      </div>

      <section className="panel">
        {alerts.length === 0 && (
          <p className="empty-state">Предупреждений пока нет.</p>
        )}

        {alerts.map((alert) => {
          const isRead = readAlerts.includes(alert.id);
          const isWarning = alert.level === "Внимание";

          return (
            <article
              className={`alert-item full-alert ${isRead ? "read" : ""}`}
              key={alert.id}
            >
              <div className={`alert-icon ${isWarning ? "warning" : ""}`}>
                {isWarning ? (
                  <TriangleAlert size={20} />
                ) : (
                  <Info size={20} />
                )}
              </div>

              <div className="alert-content">
                <div className="alert-title-row">
                  <strong>{alert.title}</strong>
                  <span>{alert.time}</span>
                </div>

                <p>{alert.description}</p>
                <small>{alert.level}</small>
              </div>

              <div className="alert-actions">
                <button
                  className="mark-read-button"
                  disabled={isRead}
                  onClick={() => markRead(alert.id)}
                >
                  <CheckCircle2 size={17} />
                  {isRead ? "Просмотрено" : "Отметить"}
                </button>

                {isAdmin && (
                  <button
                    className="delete-button"
                    onClick={() => deleteAlert(alert.id)}
                  >
                    <Trash2 size={16} />
                    Удалить
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </section>

      <p className="muted-note">
        {isAdmin
          ? "Режим администратора: доступно создание и удаление предупреждений."
          : "Режим пользователя: доступен просмотр предупреждений и отметка о прочтении."}
      </p>
    </div>
  );
}
