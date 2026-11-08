import { Bell, Info, TriangleAlert } from "lucide-react";

type Alert = { id: number; title: string; description: string; time: string; level: string };

export default function AlertList({ alerts }: { alerts: Alert[] }) {
  return (
    <section className="panel alerts-panel">
      <div className="panel-heading"><div><h2>Последние события</h2><p>Предупреждения создаются по показаниям</p></div><Bell size={20} /></div>
      <div className="alert-list">
        {alerts.length === 0 && <p className="empty-state">Предупреждений пока нет.</p>}
        {alerts.map((alert) => <article className="alert-item" key={alert.id}>
          <div className={`alert-icon ${alert.level === "Внимание" ? "warning" : ""}`}>{alert.level === "Внимание" ? <TriangleAlert size={19} /> : <Info size={19} />}</div>
          <div className="alert-content"><div className="alert-title-row"><strong>{alert.title}</strong><span>{alert.time}</span></div><p>{alert.description}</p><small>{alert.level}</small></div>
        </article>)}
      </div>
    </section>
  );
}
