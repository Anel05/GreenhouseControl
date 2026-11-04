
import { useState } from "react";
import { Search, Cpu, Plus, Trash2, Power } from "lucide-react";
import { mockSensors } from "../data/mockData";

type SensorsProps = {
  role: "ADMIN" | "USER";
};

export default function Sensors({ role }: SensorsProps) {
  const [sensors, setSensors] = useState(mockSensors);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [value, setValue] = useState("");

  const isAdmin = role === "ADMIN";

  const filteredSensors = sensors.filter((sensor) =>
    `${sensor.name} ${sensor.type}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  function addSensor(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!name.trim() || !type.trim() || !value.trim()) return;

    setSensors((previous) => [
      ...previous,
      {
        id: Date.now(),
        name: name.trim(),
        type: type.trim(),
        value: value.trim(),
        status: "Активен",
      },
    ]);

    setName("");
    setType("");
    setValue("");
    setShowForm(false);
  }

  function deleteSensor(id: number) {
    setSensors((previous) =>
      previous.filter((sensor) => sensor.id !== id)
    );
  }

  function toggleSensor(id: number) {
    setSensors((previous) =>
      previous.map((sensor) =>
        sensor.id === id
          ? {
              ...sensor,
              status:
                sensor.status === "Активен"
                  ? "Отключён"
                  : "Активен",
            }
          : sensor
      )
    );
  }

  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">МОНИТОРИНГ</span>
          <h1>Датчики</h1>
          <p>
            Список датчиков и последние демонстрационные измерения.
          </p>
        </div>

        {isAdmin && (
          <button
            className="primary-button"
            onClick={() => setShowForm(!showForm)}
          >
            <Plus size={18} />
            Добавить датчик
          </button>
        )}
      </div>

      {isAdmin && showForm && (
        <form className="panel greenhouse-form" onSubmit={addSensor}>
          <h2>Новый датчик</h2>

          <label htmlFor="sensor-name">Название</label>
          <input
            id="sensor-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Например, Датчик температуры T-02"
            required
          />

          <label htmlFor="sensor-type">Тип датчика</label>
          <input
            id="sensor-type"
            value={type}
            onChange={(event) => setType(event.target.value)}
            placeholder="Например, Температура"
            required
          />

          <label htmlFor="sensor-value">Последнее значение</label>
          <input
            id="sensor-value"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Например, 25 °C"
            required
          />

          <button className="submit-button" type="submit">
            Сохранить датчик
          </button>
        </form>
      )}

      <div className="search-field">
        <Search size={19} />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Поиск по названию или типу..."
          aria-label="Поиск датчиков"
        />
      </div>

      <div className="panel table-panel">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Датчик</th>
                <th>Тип</th>
                <th>Последнее значение</th>
                <th>Состояние</th>
                {isAdmin && <th>Управление</th>}
              </tr>
            </thead>

            <tbody>
              {filteredSensors.map((sensor) => (
                <tr key={sensor.id}>
                  <td>
                    <span className="table-name">
                      <Cpu size={18} />
                      {sensor.name}
                    </span>
                  </td>

                  <td>{sensor.type}</td>

                  <td>
                    <strong>{sensor.value}</strong>
                  </td>

                  <td>
                    <span className="status-pill">
                      {sensor.status}
                    </span>
                  </td>

                  {isAdmin && (
                    <td>
                      <div className="sensor-actions">
                        <button
                          className="secondary-button"
                          onClick={() => toggleSensor(sensor.id)}
                          type="button"
                        >
                          <Power size={15} />
                          {sensor.status === "Активен"
                            ? "Отключить"
                            : "Включить"}
                        </button>

                        <button
                          className="delete-button"
                          onClick={() => deleteSensor(sensor.id)}
                          type="button"
                          aria-label={`Удалить ${sensor.name}`}
                        >
                          <Trash2 size={15} />
                          Удалить
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {filteredSensors.length === 0 && (
            <p className="empty-state">Датчики не найдены.</p>
          )}
        </div>
      </div>

      <p className="muted-note">
        {isAdmin
          ? "Режим администратора: доступно управление датчиками."
          : "Режим пользователя: доступен только просмотр датчиков."}
      </p>
    </div>
  );
}
