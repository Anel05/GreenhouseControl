
import { useState } from "react";
import { Link } from "react-router-dom";
import { Leaf, Eye, EyeOff, ArrowLeft } from "lucide-react";

type RegisterProps = {
  onRegister: (user: {
    id: string;
    name: string;
    email: string;
    role: "ADMIN" | "USER";
  }) => void;
};

export default function Register({ onRegister }: RegisterProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");

    if (
      !name.trim() ||
      !email.trim() ||
      !password ||
      !confirmPassword
    ) {
      setError("Заполните все поля.");
      return;
    }

    if (password.length < 8) {
      setError("Пароль должен содержать минимум 8 символов.");
      return;
    }

    if (password.length > 72) {
      setError("Пароль слишком длинный.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Пароли не совпадают.");
      return;
    }

    try {
      setLoading(true);

      const registerResponse = await fetch(
        "http://localhost:3000/api/auth/register",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            name: name.trim(),
            email: email.trim(),
            password,
          }),
        }
      );

      const registerData = await registerResponse.json();

      if (!registerResponse.ok) {
        const validationErrors = registerData.errors
          ? Object.values(registerData.errors).flat().join(" ")
          : "";

        setError(
          validationErrors ||
            registerData.message ||
            "Не удалось зарегистрироваться."
        );
        return;
      }

      const loginResponse = await fetch(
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

      const loginData = await loginResponse.json();

      if (!loginResponse.ok) {
        setError(
          "Регистрация выполнена. Теперь войдите в систему."
        );
        return;
      }

      onRegister(loginData.user);
    } catch (error) {
      console.error("Ошибка регистрации:", error);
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
          <h1>Создайте свой аккаунт.</h1>
          <p>
            Получите доступ к системе мониторинга
            и управления теплицами.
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

          <h2>Регистрация</h2>
          <p>Создайте аккаунт для работы с теплицами.</p>

          <label htmlFor="name">Имя</label>
          <input
            id="name"
            type="text"
            placeholder="Ваше имя"
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={50}
            required
          />

          <label htmlFor="register-email">
            Электронная почта
          </label>
          <input
            id="register-email"
            type="email"
            placeholder="example@mail.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="register-password">Пароль</label>
          <div className="password-field">
            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              placeholder="Минимум 8 символов"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              maxLength={72}
              required
            />

            <button
              type="button"
              className="password-toggle"
              onClick={() =>
                setShowPassword((previous) => !previous)
              }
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

          <label htmlFor="confirm-password">
            Повторите пароль
          </label>
          <input
            id="confirm-password"
            type="password"
            placeholder="Повторите пароль"
            value={confirmPassword}
            onChange={(event) =>
              setConfirmPassword(event.target.value)
            }
            required
          />

          {error && <p className="form-error">{error}</p>}

          <button
            className="submit-button"
            type="submit"
            disabled={loading}
          >
            {loading
              ? "Создание аккаунта..."
              : "Зарегистрироваться"}
          </button>

          <p className="login-hint">
            Уже есть аккаунт? <Link to="/login">Войти</Link>
          </p>
        </form>
      </section>
    </main>
  );
}

