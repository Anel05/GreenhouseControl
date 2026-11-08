import { useEffect, useState } from "react";
import { Bell, CheckCircle2, Info, TriangleAlert, Trash2 } from "lucide-react";

type Alert = { id: number; title: string; description: string; severity: string; is_read: boolean; value: number; metric: string; sensor_name: string; time: string; level: string };

async function fetchAlerts(): Promise<Alert[]> {
  const response = await fetch("http://localhost:3000/api/monitoring/alerts", { credentials: "include" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Не удалось загрузить предупреждения.");
  return data.alerts;
}

export default function Alerts({ role }: { role: "ADMIN" | "USER" }) {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [error, setError] = useState("");
  const isAdmin = role === "ADMIN";

  useEffect(() => {
    let active = true;
    const refresh = () => {
      fetchAlerts()
        .then((data) => { if (active) setAlerts(data); })
        .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Ошибка соединения с сервером."); });
    };
    refresh();
    const timer = window.setInterval(refresh, 5_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  async function markRead(alert: Alert) {
    try {
      const response = await fetch(`http://localhost:3000/api/monitoring/alerts/${alert.id}/read`, { method: "PATCH", credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Не удалось обновить предупреждение.");
      setAlerts((previous) => previous.map((item) => item.id === alert.id ? { ...item, is_read: true } : item));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка соединения с сервером."); }
  }

  async function deleteAlert(alert: Alert) {
    if (!window.confirm("Удалить это предупреждение?")) return;
    try {
      const response = await fetch(`http://localhost:3000/api/monitoring/alerts/${alert.id}`, { method: "DELETE", credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Не удалось удалить предупреждение.");
      setAlerts((previous) => previous.filter((item) => item.id !== alert.id));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка соединения с сервером."); }
  }

  return (
    <div className="dashboard-page">
      <div className="page-heading"><div><span className="eyebrow">СОБЫТИЯ СИСТЕМЫ</span><h1>Предупреждения</h1><p>События создаются автоматически по показаниям датчиков.</p></div></div>
      {error && <p className="form-error">{error}</p>}
      <div className="overview-card alerts-summary"><div className="overview-icon"><Bell /></div><span>Не просмотрено</span><strong>{alerts.filter((alert) => !alert.is_read).length}</strong></div>
      <section className="panel">
        {alerts.length === 0 && <p className="empty-state">Предупреждений пока нет.</p>}
        {alerts.map((alert) => {
          const warning = alert.severity === "warning";
          return <article className={`alert-item full-alert ${alert.is_read ? "read" : ""}`} key={alert.id}>
            <div className={`alert-icon ${warning ? "warning" : ""}`}>{warning ? <TriangleAlert size={20} /> : <Info size={20} />}</div>
            <div className="alert-content"><div className="alert-title-row"><strong>{alert.title}</strong><span>{alert.time}</span></div><p>{alert.description}</p><small>{alert.sensor_name} · значение {Number(alert.value).toFixed(1)} · {alert.level}</small></div>
            <div className="alert-actions"><button className="mark-read-button" disabled={alert.is_read} onClick={() => void markRead(alert)}><CheckCircle2 size={17} />{alert.is_read ? "Просмотрено" : "Отметить"}</button>{isAdmin && <button className="delete-button" onClick={() => void deleteAlert(alert)}><Trash2 size={16} />Удалить</button>}</div>
          </article>;
        })}
      </section>
      <p className="muted-note">Предупреждение появляется, когда показатель выходит за установленный диапазон.</p>
    </div>
  );
}
