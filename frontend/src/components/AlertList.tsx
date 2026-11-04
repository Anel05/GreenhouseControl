
import { Bell, Info, TriangleAlert } from "lucide-react";
import { mockAlerts } from "../data/mockData";

export default function AlertList() {
  return (
    <section className="panel alerts-panel">
      <div className="panel-heading">
        <div>
          <h2>Последние события</h2>
          <p>Состояние тепличного комплекса</p>
        </div>

        <Bell size={20} />
      </div>

      <div className="alert-list">
        {mockAlerts.map((alert) => (
          <article className="alert-item" key={alert.id}>
            <div
              className={`alert-icon ${
                alert.level === "Внимание" ? "warning" : ""
              }`}
            >
              {alert.level === "Внимание" ? (
                <TriangleAlert size={19} />
              ) : (
                <Info size={19} />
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
          </article>
        ))}
      </div>
    </section>
  );
}
