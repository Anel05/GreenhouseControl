
import {
  LayoutDashboard,
  House,
  Cpu,
  ChartNoAxesCombined,
  Bell,
  Bot,
  GraduationCap,
  LogOut,
} from "lucide-react";

export type PageName =
  | "dashboard"
  | "greenhouses"
  | "sensors"
  | "analytics"
  | "alerts"
  | "quiz"
  | "assistant";

type SidebarProps = {
  activePage: PageName;
  onNavigate: (page: PageName) => void;
  onLogout: () => void;
};

const links = [
  { id: "dashboard", label: "Панель управления", icon: LayoutDashboard },
  { id: "greenhouses", label: "Теплицы", icon: House },
  { id: "sensors", label: "Датчики", icon: Cpu },
  { id: "analytics", label: "Аналитика", icon: ChartNoAxesCombined },
  { id: "alerts", label: "Предупреждения", icon: Bell },
  { id: "quiz", label: "Викторина", icon: GraduationCap },
  { id: "assistant", label: "AI-помощник", icon: Bot },
] as const;

export default function Sidebar({
  activePage,
  onNavigate,
  onLogout,
}: SidebarProps) {
  return (
    <aside className="sidebar">
      <p className="sidebar-label">ГЛАВНОЕ МЕНЮ</p>

      <nav className="side-nav">
        {links.map((link) => {
          const Icon = link.icon;

          return (
            <button
              key={link.id}
              className={`nav-item ${
                activePage === link.id ? "active" : ""
              }`}
              onClick={() => onNavigate(link.id)}
            >
              <Icon size={19} />
              <span>{link.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-bottom">
        <button className="nav-item logout" onClick={onLogout}>
          <LogOut size={19} />
          <span>Выйти</span>
        </button>
      </div>
    </aside>
  );
}
