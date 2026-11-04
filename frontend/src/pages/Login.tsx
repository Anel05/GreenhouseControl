
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Leaf,
  Eye,
  EyeOff,
  ArrowLeft,
} from "lucide-react";

type LoginProps = {
  onLogin: (user: {
    id: string;
    name: string;
    email: string;
    role: "ADMIN" | "USER";
  }) => void;
};

export default function Login({ onLogin }: LoginProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Заполните все поля.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(
        "http://localhost:3000/api/auth/login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            email: email.trim(),
            password,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Не удалось войти.");
        return;
      }

      onLogin(data.user);
    } catch (error) {
      console.error("Ошибка входа:", error);
      setError("Не удалось подключиться к серверу.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-decoration">
        <Link to="/" className="home-brand">
          <Leaf size={28} />
          <span>GREENHOUSE CONTROL</span>
        </Link>

        <div>
          <span className="eyebrow">SMART GREENHOUSE</span>
          <h1>Технологии для здорового роста.</h1>
          <p>
            Мониторинг микроклимата и ресурсов
            в единой системе управления.
          </p>
        </div>

        <span className="login-decoration-footer">
          GREENHOUSE CONTROL DASHBOARD
        </span>
      </section>

      <section className="login-form-side">
        <Link to="/" className="back-link">
          <ArrowLeft size={17} />
          На главную
        </Link>

        <form className="login-form" onSubmit={handleSubmit}>
          <div className="login-leaf">
            <Leaf size={25} />
          </div>

          <h2>Добро пожаловать!</h2>
          <p>Войдите в панель управления теплицами.</p>

          <label htmlFor="email">Электронная почта</label>
          <input
            id="email"
            type="email"
            placeholder="example@mail.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />

          <label htmlFor="password">Пароль</label>

          <div className="password-field">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Введите пароль"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((previous) => !previous)}
              aria-label={
                showPassword ? "Скрыть пароль" : "Показать пароль"
              }
            >
              {showPassword ? (
                <EyeOff size={19} />
              ) : (
                <Eye size={19} />
              )}
            </button>
          </div>

          {error && <p className="form-error">{error}</p>}

          <button
            className="submit-button"
            type="submit"
            disabled={loading}
          >
            {loading ? "Выполняется вход..." : "Войти в систему"}
          </button>

          <p className="login-hint">
            Нет аккаунта? <Link to="/register">Зарегистрироваться</Link>
          </p>
        </form>
      </section>
    </main>
  );
}

