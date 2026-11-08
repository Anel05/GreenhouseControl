
import {
  Thermometer,
  Droplets,
  Wind,
  Sprout,
  type LucideIcon,
} from "lucide-react";

type MetricCardProps = {
  title: string;
  value: number | null;
  unit: string;
  status: string;
  icon: string;
};

const icons: Record<string, LucideIcon> = {
  thermometer: Thermometer,
  droplets: Droplets,
  wind: Wind,
  sprout: Sprout,
};

export default function MetricCard({
  title,
  value,
  unit,
  status,
  icon,
}: MetricCardProps) {
  const Icon = icons[icon] ?? Sprout;

  return (
    <article className="metric-card">
      <div className="metric-top">
        <span className="metric-title">{title}</span>

        <div className="metric-icon">
          <Icon size={21} />
        </div>
      </div>

      <div className="metric-value">
        {value === null ? "—" : value}
        <span>{unit}</span>
      </div>

      <div className="metric-bottom">
        <span className="status-dot" />
        <span>{status}</span>
      </div>
    </article>
  );
}
