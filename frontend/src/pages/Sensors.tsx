import { useEffect, useMemo, useState } from "react";
import { Search, Cpu, Plus, Trash2, Power } from "lucide-react";

type Metric = "temperature" | "humidity" | "co2" | "soil";
type Sensor = { id: string; name: string; metric: Metric; enabled: boolean; greenhouse_name: string; value: number | null; recorded_at: string | null };
type Greenhouse = { id: string; name: string };
const metricLabels: Record<Metric, string> = { temperature: "Температура", humidity: "Влажность воздуха", co2: "Уровень CO₂", soil: "Влажность почвы" };
const units: Record<Metric, string> = { temperature: "°C", humidity: "%", co2: "ppm", soil: "%" };

async function fetchMonitoringData(): Promise<{ sensors: Sensor[]; greenhouses: Greenhouse[] }> {
  const [sensorResponse, greenhouseResponse] = await Promise.all([
    fetch("http://localhost:3000/api/monitoring/sensors", { credentials: "include" }),
    fetch("http://localhost:3000/api/greenhouses", { credentials: "include" }),
  ]);
  const [sensorData, greenhouseData] = await Promise.all([sensorResponse.json(), greenhouseResponse.json()]);
  if (!sensorResponse.ok) throw new Error(sensorData.message || "Не удалось загрузить датчики.");
  if (!greenhouseResponse.ok) throw new Error(greenhouseData.message || "Не удалось загрузить теплицы.");
  return { sensors: sensorData.sensors, greenhouses: greenhouseData.greenhouses };
}

export default function Sensors({ role }: { role: "ADMIN" | "USER" }) {
  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [greenhouses, setGreenhouses] = useState<Greenhouse[]>([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [metric, setMetric] = useState<Metric>("temperature");
  const [greenhouseId, setGreenhouseId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const isAdmin = role === "ADMIN";

  async function loadData() {
    const data = await fetchMonitoringData();
    setSensors(data.sensors);
    setGreenhouses(data.greenhouses);
    setGreenhouseId((current) => current || data.greenhouses[0]?.id || "");
  }

  useEffect(() => {
    let active = true;
    const refresh = () => {
      fetchMonitoringData()
        .then((data) => {
          if (!active) return;
          setSensors(data.sensors);
          setGreenhouses(data.greenhouses);
          setGreenhouseId((current) => current || data.greenhouses[0]?.id || "");
          setLoading(false);
        })
        .catch((reason: unknown) => {
          if (!active) return;
          setError(reason instanceof Error ? reason.message : "Ошибка соединения с сервером.");
          setLoading(false);
        });
    };
    refresh();
    const timer = window.setInterval(refresh, 5_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const filteredSensors = useMemo(() => sensors.filter((sensor) =>
    `${sensor.name} ${metricLabels[sensor.metric]} ${sensor.greenhouse_name}`.toLowerCase().includes(search.toLowerCase())
  ), [sensors, search]);

  async function addSensor(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    try {
      const response = await fetch("http://localhost:3000/api/monitoring/sensors", {
        method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ greenhouseId, name: name.trim(), metric }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Не удалось добавить датчик.");
      setName(""); setShowForm(false); await loadData();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка соединения с сервером."); }
  }

  async function toggleSensor(sensor: Sensor) {
    setError("");
    try {
      const response = await fetch(`http://localhost:3000/api/monitoring/sensors/${encodeURIComponent(sensor.id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ enabled: !sensor.enabled }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Не удалось изменить датчик.");
      setSensors((previous) => previous.map((item) => item.id === sensor.id ? { ...item, enabled: data.sensor.enabled } : item));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка соединения с сервером."); }
  }

  async function deleteSensor(sensor: Sensor) {
    if (!window.confirm(`Удалить датчик «${sensor.name}» вместе с его измерениями?`)) return;
    setError("");
    try {
      const response = await fetch(`http://localhost:3000/api/monitoring/sensors/${encodeURIComponent(sensor.id)}`, { method: "DELETE", credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Не удалось удалить датчик.");
      setSensors((previous) => previous.filter((item) => item.id !== sensor.id));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Ошибка соединения с сервером."); }
  }

  return (
    <div className="dashboard-page">
      <div className="page-heading"><div><span className="eyebrow">МОНИТОРИНГ</span><h1>Датчики</h1><p>Состояние и последние показания из PostgreSQL.</p></div>{isAdmin && <button className="primary-button" onClick={() => setShowForm((value) => !value)}><Plus size={18} />Добавить датчик</button>}</div>
      {error && <p className="form-error">{error}</p>}
      {isAdmin && showForm && <form className="panel greenhouse-form" onSubmit={addSensor}>
        <h2>Новый датчик</h2>
        <label htmlFor="sensor-name">Название</label><input id="sensor-name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={120} placeholder="Например, T-03" required />
        <label htmlFor="sensor-greenhouse">Теплица</label><select id="sensor-greenhouse" value={greenhouseId} onChange={(event) => setGreenhouseId(event.target.value)} required>{greenhouses.map((house) => <option key={house.id} value={house.id}>{house.name}</option>)}</select>
        <label htmlFor="sensor-metric">Тип показателя</label><select id="sensor-metric" value={metric} onChange={(event) => setMetric(event.target.value as Metric)}>{Object.entries(metricLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
        <button className="submit-button" type="submit" disabled={!greenhouseId}>Сохранить датчик</button>
      </form>}
      <div className="search-field"><Search size={19} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Поиск по названию, типу или теплице..." aria-label="Поиск датчиков" /></div>
      {loading ? <p>Загрузка датчиков...</p> : <div className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>Датчик</th><th>Теплица</th><th>Тип</th><th>Последнее значение</th><th>Состояние</th>{isAdmin && <th>Управление</th>}</tr></thead><tbody>
        {filteredSensors.map((sensor) => <tr key={sensor.id}><td><span className="table-name"><Cpu size={18} />{sensor.name}</span></td><td>{sensor.greenhouse_name}</td><td>{metricLabels[sensor.metric]}</td><td><strong>{sensor.value === null ? "Ожидание" : `${Number(sensor.value).toFixed(1)} ${units[sensor.metric]}`}</strong></td><td><span className="status-pill">{sensor.enabled ? "Активен" : "Отключён"}</span></td>{isAdmin && <td><div className="sensor-actions"><button className="secondary-button" onClick={() => void toggleSensor(sensor)} type="button"><Power size={15} />{sensor.enabled ? "Отключить" : "Включить"}</button><button className="delete-button" onClick={() => void deleteSensor(sensor)} type="button" aria-label={`Удалить ${sensor.name}`}><Trash2 size={15} />Удалить</button></div></td>}</tr>)}
      </tbody></table>{filteredSensors.length === 0 && <p className="empty-state">Датчики не найдены.</p>}</div></div>}
      <p className="muted-note">Показания создаются симулятором на backend, пока реальные устройства не подключены.</p>
    </div>
  );
}
