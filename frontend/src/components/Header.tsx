
import { Leaf, Bell } from "lucide-react";

type HeaderProps = {
  onOpenAlerts: () => void;
};

export default function Header({ onOpenAlerts }: HeaderProps) {
  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-icon">
          <Leaf size={23} />
        </div>

        <div>
          <strong>GREENHOUSE</strong>
          <span>CONTROL DASHBOARD</span>
        </div>
      </div>

      <button
        className="icon-button"
        onClick={onOpenAlerts}
        aria-label="Открыть предупреждения"
      >
        <Bell size={21} />
      </button>
    </header>
  );
}
