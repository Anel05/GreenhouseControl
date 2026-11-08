import { useEffect, useState } from "react";
import { Plus, House, MapPin, Trash2, Pencil, X } from "lucide-react";

type Thresholds = {
  temperatureMin: number; temperatureMax: number;
  humidityMin: number; humidityMax: number;
  co2Min: number; co2Max: number;
  soilMin: number; soilMax: number;
};
type CropChoice = "tomatoes" | "cucumbers" | "peppers" | "lettuce" | "other";
type Greenhouse = { id: string; name: string; crop: string; area: number; thresholds: Thresholds };
type CropPreset = { crop: string; thresholds: Thresholds };

const cropPresets: Record<CropChoice, CropPreset> = {
  tomatoes: { crop: "Томаты", thresholds: { temperatureMin: 18, temperatureMax: 30, humidityMin: 45, humidityMax: 75, co2Min: 400, co2Max: 1200, soilMin: 40, soilMax: 75 } },
  cucumbers: { crop: "Огурцы", thresholds: { temperatureMin: 20, temperatureMax: 30, humidityMin: 60, humidityMax: 85, co2Min: 400, co2Max: 1200, soilMin: 50, soilMax: 80 } },
  peppers: { crop: "Перец", thresholds: { temperatureMin: 18, temperatureMax: 30, humidityMin: 45, humidityMax: 70, co2Min: 400, co2Max: 1200, soilMin: 40, soilMax: 75 } },
  lettuce: { crop: "Салат", thresholds: { temperatureMin: 15, temperatureMax: 24, humidityMin: 50, humidityMax: 75, co2Min: 400, co2Max: 1000, soilMin: 40, soilMax: 70 } },
  other: { crop: "Другая культура", thresholds: { temperatureMin: 10, temperatureMax: 30, humidityMin: 30, humidityMax: 85, co2Min: 250, co2Max: 1500, soilMin: 25, soilMax: 85 } },
};

const cropChoiceByName: Record<string, CropChoice> = {
  "томаты": "tomatoes", "огурцы": "cucumbers", "перец": "peppers", "салат": "lettuce",
};

function getErrorMessage(reason: unknown) {
  return reason instanceof Error ? reason.message : "Ошибка соединения с сервером.";
}

export default function Greenhouses({ role }: { role: "ADMIN" | "USER" }) {
  const [greenhouses, setGreenhouses] = useState<Greenhouse[]>([]);
  const [name, setName] = useState("");
  const [cropChoice, setCropChoice] = useState<CropChoice>("tomatoes");
  const [customCrop, setCustomCrop] = useState("");
  const [thresholds, setThresholds] = useState<Thresholds>(cropPresets.tomatoes.thresholds);
  const [area, setArea] = useState("100");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const isAdmin = role === "ADMIN";

  useEffect(() => {
    let active = true;
    fetch("http://localhost:3000/api/greenhouses", { credentials: "include" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || "Не удалось загрузить теплицы.");
        if (active) setGreenhouses(data.greenhouses);
      })
      .catch((reason: unknown) => { if (active) setError(getErrorMessage(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function resetForm() {
    setName(""); setCropChoice("tomatoes"); setCustomCrop(""); setArea("100");
    setThresholds(cropPresets.tomatoes.thresholds); setEditingId(null); setShowForm(false);
  }

  function chooseCrop(choice: CropChoice) {
    setCropChoice(choice);
    setThresholds(cropPresets[choice].thresholds);
    if (choice !== "other") setCustomCrop("");
  }

  function editGreenhouse(greenhouse: Greenhouse) {
    const normalizedCrop = greenhouse.crop.trim().toLocaleLowerCase("ru-RU");
    const choice = cropChoiceByName[normalizedCrop] ?? "other";
    setEditingId(greenhouse.id);
    setName(greenhouse.name);
    setArea(String(greenhouse.area));
    setCropChoice(choice);
    setCustomCrop(choice === "other" ? greenhouse.crop : "");
    setThresholds(greenhouse.thresholds ?? cropPresets[choice].thresholds);
    setError(""); setMessage(""); setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveGreenhouse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage("");
    if (!isAdmin) { setError("Создавать и редактировать теплицы может только администратор."); return; }
    const crop = cropChoice === "other" ? customCrop.trim() : cropPresets[cropChoice].crop;
    if (!name.trim() || !crop || Number(area) <= 0) { setError("Заполните поля теплицы корректно."); return; }

    try {
      setSaving(true);
      const response = await fetch(
        editingId
          ? `http://localhost:3000/api/greenhouses/${encodeURIComponent(editingId)}`
          : "http://localhost:3000/api/greenhouses",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ name: name.trim(), crop, area: Number(area), thresholds }),
        }
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Не удалось сохранить теплицу.");
      setGreenhouses((previous) => editingId
        ? previous.map((item) => item.id === editingId ? data.greenhouse : item)
        : [...previous, data.greenhouse]);
      setMessage(editingId ? "Изменения теплицы сохранены." : "Теплица успешно добавлена.");
      resetForm();
    } catch (reason) { setError(getErrorMessage(reason)); }
    finally { setSaving(false); }
  }

  async function deleteGreenhouse(greenhouse: Greenhouse) {
    if (!window.confirm(`Удалить теплицу «${greenhouse.name}»? Её датчики и история показаний также будут удалены.`)) return;
    setError(""); setMessage("");
    try {
      const response = await fetch(`http://localhost:3000/api/greenhouses/${encodeURIComponent(greenhouse.id)}`, { method: "DELETE", credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Не удалось удалить теплицу.");
      setGreenhouses((previous) => previous.filter((item) => item.id !== greenhouse.id));
      setMessage("Теплица удалена.");
    } catch (reason) { setError(getErrorMessage(reason)); }
  }

  function updateThreshold(field: keyof Thresholds, value: string) {
    setThresholds((previous) => ({ ...previous, [field]: value === "" ? 0 : Number(value) }));
  }

  const thresholdRows: { title: string; min: keyof Thresholds; max: keyof Thresholds; unit: string; inputMin: number; inputMax: number; step: number }[] = [
    { title: "Температура воздуха", min: "temperatureMin", max: "temperatureMax", unit: "°C", inputMin: -10, inputMax: 60, step: 0.5 },
    { title: "Влажность воздуха", min: "humidityMin", max: "humidityMax", unit: "%", inputMin: 0, inputMax: 100, step: 1 },
    { title: "Уровень CO₂", min: "co2Min", max: "co2Max", unit: "ppm", inputMin: 0, inputMax: 10000, step: 10 },
    { title: "Влажность почвы", min: "soilMin", max: "soilMax", unit: "%", inputMin: 0, inputMax: 100, step: 1 },
  ];

  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div><span className="eyebrow">ОБЪЕКТЫ</span><h1>Мои теплицы</h1><p>Задайте диапазоны датчиков для каждой культуры.</p></div>
        {isAdmin && <button className="primary-button" onClick={() => { if (showForm) resetForm(); else { setEditingId(null); setName(""); setCropChoice("tomatoes"); setCustomCrop(""); setArea("100"); setThresholds(cropPresets.tomatoes.thresholds); setShowForm(true); setError(""); setMessage(""); } }}><Plus size={18} />{showForm ? (editingId ? "Отменить редактирование" : "Закрыть форму") : "Добавить теплицу"}</button>}
      </div>

      <p className="muted-note">Ваша роль: <strong>{role}</strong></p>
      {error && <p className="form-error">{error}</p>}
      {message && <p className="success-message">{message}</p>}

      {showForm && isAdmin && <form className="panel greenhouse-form greenhouse-editor" onSubmit={saveGreenhouse}>
        <div className="editor-title"><h2>{editingId ? "Редактирование теплицы" : "Новая теплица"}</h2><button type="button" className="icon-button editor-close" onClick={resetForm} aria-label="Закрыть форму"><X size={18} /></button></div>
        <label htmlFor="greenhouse-name">Название теплицы</label>
        <input id="greenhouse-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Например, Теплица №3" minLength={2} maxLength={100} required />

        <label htmlFor="greenhouse-crop">Выращиваемая культура</label>
        <select id="greenhouse-crop" value={cropChoice} onChange={(event) => chooseCrop(event.target.value as CropChoice)}>
          <option value="tomatoes">Томаты</option><option value="cucumbers">Огурцы</option><option value="peppers">Перец</option><option value="lettuce">Салат</option><option value="other">Другая культура</option>
        </select>
        {cropChoice === "other" && <><label htmlFor="custom-crop">Название культуры</label><input id="custom-crop" value={customCrop} onChange={(event) => setCustomCrop(event.target.value)} placeholder="Укажите культуру" minLength={2} maxLength={100} required /></>}
        <p className="threshold-hint">Выбрана культура «{cropChoice === "other" ? (customCrop || "Другая культура") : cropPresets[cropChoice].crop}». Ниже указаны примерные стартовые диапазоны симулятора — их можно изменить под свои условия.</p>

        <label htmlFor="greenhouse-area">Площадь, м²</label>
        <input id="greenhouse-area" type="number" min="1" max="100000" value={area} onChange={(event) => setArea(event.target.value)} required />

        <fieldset className="threshold-fields"><legend>Диапазоны датчиков</legend>
          {thresholdRows.map((row) => <div className="threshold-row" key={row.min}>
            <span>{row.title}</span>
            <label><span>Мин.</span><input aria-label={`${row.title}, минимум`} type="number" min={row.inputMin} max={row.inputMax} step={row.step} value={thresholds[row.min]} onChange={(event) => updateThreshold(row.min, event.target.value)} required /></label>
            <span className="threshold-separator">—</span>
            <label><span>Макс.</span><input aria-label={`${row.title}, максимум`} type="number" min={row.inputMin} max={row.inputMax} step={row.step} value={thresholds[row.max]} onChange={(event) => updateThreshold(row.max, event.target.value)} required /></label>
            <small>{row.unit}</small>
          </div>)}
        </fieldset>

        <div className="editor-actions"><button className="submit-button" type="submit" disabled={saving}>{saving ? "Сохранение..." : editingId ? "Сохранить изменения" : "Создать теплицу"}</button><button className="secondary-button" type="button" onClick={resetForm}>Отмена</button></div>
      </form>}

      {loading ? <p>Загрузка списка теплиц...</p> : <section className="greenhouse-grid">
        {greenhouses.length === 0 ? <p className="muted-note">Теплицы пока не добавлены.</p> : greenhouses.map((greenhouse) => <article className="greenhouse-card" key={greenhouse.id}>
          <div className="greenhouse-card-icon"><House size={27} /></div>
          <div className="greenhouse-card-title"><h2>{greenhouse.name}</h2><span className="status-pill">Активный объект</span></div>
          <p>Культура: {greenhouse.crop}</p><p>Площадь: {greenhouse.area} м²</p><p><MapPin size={15} />Пороги датчиков настроены</p>
          {greenhouse.thresholds && <div className="greenhouse-threshold-summary"><span>Температура {greenhouse.thresholds.temperatureMin}–{greenhouse.thresholds.temperatureMax} °C</span><span>Влажность {greenhouse.thresholds.humidityMin}–{greenhouse.thresholds.humidityMax}%</span><span>CO₂ {greenhouse.thresholds.co2Min}–{greenhouse.thresholds.co2Max} ppm</span><span>Почва {greenhouse.thresholds.soilMin}–{greenhouse.thresholds.soilMax}%</span></div>}
          {isAdmin && <div className="greenhouse-card-actions"><button className="secondary-button" onClick={() => editGreenhouse(greenhouse)}><Pencil size={15} />Редактировать</button><button className="delete-button" onClick={() => void deleteGreenhouse(greenhouse)}><Trash2 size={16} />Удалить</button></div>}
        </article>)}
      </section>}
      {!isAdmin && <p className="muted-note">Вы можете просматривать теплицы и их диапазоны датчиков. Создание и редактирование доступно администратору.</p>}
    </div>
  );
}
