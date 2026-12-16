
import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useNavigate,
} from "react-router-dom";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Greenhouses from "./pages/Greenhouses";
import Sensors from "./pages/Sensors";
import Analytics from "./pages/Analytics";
import Alerts from "./pages/Alerts";
import AiAssistant from "./pages/AiAssistant";
import Quiz from "./pages/Quiz";

import Header from "./components/Header";
import Sidebar, { type PageName } from "./components/Sidebar";

// Тип авторизованного пользователя
export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "USER";
};

type WorkspaceProps = {
  user: AuthUser;
  onLogout: () => Promise<void>;
};

function Workspace({ user, onLogout }: WorkspaceProps) {
  const [activePage, setActivePage] =
    useState<PageName>("dashboard");

  const navigate = useNavigate();

  function openPage(page: PageName) {
    setActivePage(page);
  }

  async function logout() {
    await onLogout();
    navigate("/login");
  }

  function renderPage() {
    switch (activePage) {
      case "dashboard":
        return <Dashboard />;

      case "greenhouses":
        return <Greenhouses role={user.role} />;

      case "sensors":
        return <Sensors role={user.role} />;

      case "analytics":
  return <Analytics role={user.role} />;

      case "alerts":
  return <Alerts role={user.role} />;

      case "quiz":
        return <Quiz role={user.role} />;

      case "assistant":
        return <AiAssistant />;

      default:
        return <Dashboard />;
    }
  }

  return (
    <div className="app-shell">
      <Header onOpenAlerts={() => openPage("alerts")} />

      <div className="workspace">
        <Sidebar
          activePage={activePage}
          onNavigate={openPage}
          onLogout={logout}
        />

        <main className="main-content">
          <div className="user-info">
            <span>{user.name}</span>
            <span className="user-role">
              {user.role}
            </span>
          </div>

          {renderPage()}

          <footer className="app-footer">
            Greenhouse Control Dashboard · Учебный проект
          </footer>
        </main>
      </div>
    </div>
  );
}

function AppRoutes() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const navigate = useNavigate();

  // Проверка авторизации при открытии приложения
  useEffect(() => {
    async function checkAuth() {
      try {
        const response = await fetch(
          "http://localhost:3000/api/auth/me",
          {
            method: "GET",
            credentials: "include",
          }
        );

        if (response.ok) {
          const data = await response.json();
          setUser(data.user);
        } else {
          setUser(null);
        }
      } catch (error) {
        console.error("Ошибка проверки авторизации:", error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }

    checkAuth();
  }, []);

  // Выход из системы
  async function handleLogout() {
    try {
      await fetch(
        "http://localhost:3000/api/auth/logout",
        {
          method: "POST",
          credentials: "include",
        }
      );
    } finally {
      setUser(null);
    }
  }

  if (loading) {
    return (
      <div className="auth-loading">
        Проверка авторизации...
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Home />} />

      <Route
        path="/login"
        element={
          user ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <Login
              onLogin={(loggedUser: AuthUser) => {
                setUser(loggedUser);
                navigate("/dashboard");
              }}
            />
          )
        }
      />

      <Route
        path="/register"
        element={
          user ? (
            <Navigate to="/dashboard" replace />
          ) : (
            <Register
              onRegister={(registeredUser: AuthUser) => {
                setUser(registeredUser);
                navigate("/dashboard");
              }}
            />
          )
        }
      />

      <Route
        path="/dashboard"
        element={
          user ? (
            <Workspace
              user={user}
              onLogout={handleLogout}
            />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
