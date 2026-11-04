
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

import { mockReadings } from "../data/mockData";

export default function SensorChart() {
  return (
    <section className="panel chart-panel">
      <div className="panel-heading">
        <div>
          <h2>Динамика показателей</h2>
          <p>Изменения температуры и влажности за день</p>
        </div>

        <span className="period-badge">Сегодня</span>
      </div>

      <div className="chart-container">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={mockReadings}
            margin={{ top: 12, right: 12, left: -15, bottom: 0 }}
          >
            <CartesianGrid
              stroke="#e8ede5"
              strokeDasharray="4 4"
            />

            <XAxis dataKey="time" tickLine={false} />
            <YAxis tickLine={false} />
            <Tooltip />
            <Legend />

            <Line
              name="Температура °C"
              type="monotone"
              dataKey="temperature"
              stroke="#315d3b"
              strokeWidth={3}
              dot={{ r: 3 }}
            />

            <Line
              name="Влажность %"
              type="monotone"
              dataKey="humidity"
              stroke="#83ad77"
              strokeWidth={3}
              dot={{ r: 3 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
