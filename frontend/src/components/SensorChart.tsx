import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";

type Reading = { time: string; temperature: number | null; humidity: number | null };

export default function SensorChart({ readings }: { readings: Reading[] }) {
  return (
    <section className="panel chart-panel">
      <div className="panel-heading"><div><h2>Динамика показателей</h2><p>Измерения из базы за последние сутки</p></div><span className="period-badge">24 часа</span></div>
      {readings.length === 0 ? <p className="empty-state">Показания появятся после первого цикла симулятора.</p> :
        <div className="chart-container"><ResponsiveContainer width="100%" height="100%">
          <LineChart data={readings} margin={{ top: 12, right: 12, left: -15, bottom: 0 }}>
            <CartesianGrid stroke="#e8ede5" strokeDasharray="4 4" /><XAxis dataKey="time" tickLine={false} /><YAxis tickLine={false} /><Tooltip /><Legend />
            <Line name="Температура °C" type="monotone" dataKey="temperature" stroke="#315d3b" strokeWidth={3} dot={false} connectNulls />
            <Line name="Влажность %" type="monotone" dataKey="humidity" stroke="#83ad77" strokeWidth={3} dot={false} connectNulls />
          </LineChart>
        </ResponsiveContainer></div>}
    </section>
  );
}
