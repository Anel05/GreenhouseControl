
import { useEffect, useState } from "react";
import { Plus, House, MapPin, Trash2 } from "lucide-react";

type Greenhouse = {
  id: string;
  name: string;
  crop: string;
  area: number;
  location?: string;
};

type GreenhousesProps = {
  role: "ADMIN" | "USER";
};

export default function Greenhouses({ role }: GreenhousesProps) {
  const [greenhouses, setGreenhouses] = useState<Greenhouse[]>([]);
  const [name, setName] = useState("");
  const [crop, setCrop] = useState("");
  const [area, setArea] = useState("100");
  const [showForm, setShowForm] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const isAdmin = role === "ADMIN";

  // Получаем список теплиц с backend
  useEffect(() => {
    async function loadGreenhouses() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          "http://localhost:3000/api/greenhouses",
          {
            method: "GET",
            credentials: "include",
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Не удалось загрузить теплицы."
          );
        }

        setGreenhouses(data.greenhouses);
      } catch (error) {
        console.error("Ошибка загрузки теплиц:", error);
        setError(
          error instanceof Error
            ? error.message
            : "Ошибка соединения с сервером."
        );
      } finally {
        setLoading(false);
      }
    }

    loadGreenhouses();
  }, []);

  // Добавление теплицы — только ADMIN
  async function addGreenhouse(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!isAdmin) {
      setError("У вас нет прав для добавления теплиц.");
      return;
    }

    if (
      !name.trim() ||
      !crop.trim() ||
      Number(area) <= 0
    ) {
      setError("Заполните все поля корректно.");
      return;
    }

    try {
      setSaving(true);

      const response = await fetch(
        "http://localhost:3000/api/greenhouses",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            name: name.trim(),
            crop: crop.trim(),
            area: Number(area),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Не удалось добавить теплицу."
        );
      }

      setGreenhouses((previous) => [
        ...previous,
        data.greenhouse,
      ]);

      setName("");
      setCrop("");
      setArea("100");
      setShowForm(false);
      setMessage("Теплица успешно добавлена.");
    } catch (error) {
      console.error("Ошибка добавления теплицы:", error);
      setError(
        error instanceof Error
          ? error.message
          : "Ошибка соединения с сервером."
      );
    } finally {
      setSaving(false);
    }
  }

  // Удаление теплицы — только ADMIN
  async function deleteGreenhouse(id: string) {
    if (!isAdmin) {
      setError("У вас нет прав для удаления теплиц.");
      return;
    }

    const confirmed = window.confirm(
      "Вы действительно хотите удалить эту теплицу?"
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `http://localhost:3000/api/greenhouses/${encodeURIComponent(id)}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Не удалось удалить теплицу."
        );
      }

      setGreenhouses((previous) =>
        previous.filter((greenhouse) => greenhouse.id !== id)
      );

      setMessage("Теплица успешно удалена.");
    } catch (error) {
      console.error("Ошибка удаления теплицы:", error);
      setError(
        error instanceof Error
          ? error.message
          : "Ошибка соединения с сервером."
      );
    }
  }

  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">ОБЪЕКТЫ</span>
          <h1>Мои теплицы</h1>
          <p>Управление тепличными объектами.</p>
        </div>

        {isAdmin && (
          <button
            className="primary-button"
            onClick={() => {
              setShowForm((previous) => !previous);
              setError("");
              setMessage("");
            }}
          >
            <Plus size={18} />
            Добавить теплицу
          </button>
        )}
      </div>

      <p className="muted-note">
        Ваша роль: <strong>{role}</strong>
      </p>

      {error && <p className="form-error">{error}</p>}
      {message && <p className="success-message">{message}</p>}

      {showForm && isAdmin && (
        <form
          className="panel greenhouse-form"
          onSubmit={addGreenhouse}
        >
          <h2>Новая теплица</h2>

          <label htmlFor="greenhouse-name">Название</label>
          <input
            id="greenhouse-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Например, Теплица №3"
            minLength={2}
            maxLength={100}
            required
          />

          <label htmlFor="greenhouse-crop">Культура</label>
          <input
            id="greenhouse-crop"
            value={crop}
            onChange={(event) => setCrop(event.target.value)}
            placeholder="Например, Перец"
            minLength={2}
            maxLength={100}
            required
          />

          <label htmlFor="greenhouse-area">Площадь, м²</label>
          <input
            id="greenhouse-area"
            type="number"
            min="1"
            max="100000"
            value={area}
            onChange={(event) => setArea(event.target.value)}
            required
          />

          <button
            className="submit-button"
            type="submit"
            disabled={saving}
          >
            {saving ? "Сохранение..." : "Сохранить"}
          </button>
        </form>
      )}

      {loading ? (
        <p>Загрузка списка теплиц...</p>
      ) : (
        <section className="greenhouse-grid">
          {greenhouses.length === 0 ? (
            <p className="muted-note">
              Теплицы пока не добавлены.
            </p>
          ) : (
            greenhouses.map((greenhouse) => (
              <article
                className="greenhouse-card"
                key={greenhouse.id}
              >
                <div className="greenhouse-card-icon">
                  <House size={27} />
                </div>

                <div className="greenhouse-card-title">
                  <h2>{greenhouse.name}</h2>
                  <span className="status-pill">
                    Активный объект
                  </span>
                </div>

                <p>Культура: {greenhouse.crop}</p>
                <p>Площадь: {greenhouse.area} м²</p>

                <p>
                  <MapPin size={15} />
                  {greenhouse.location || "Не указан"}
                </p>

                {isAdmin && (
                  <button
                    className="delete-button"
                    onClick={() =>
                      deleteGreenhouse(greenhouse.id)
                    }
                  >
                    <Trash2 size={16} />
                    Удалить
                  </button>
                )}
              </article>
            ))
          )}
        </section>
      )}

      {!isAdmin && (
        <p className="muted-note">
          Вы можете просматривать теплицы. Добавление и удаление
          доступно только администратору.
        </p>
      )}
    </div>
  );
}
