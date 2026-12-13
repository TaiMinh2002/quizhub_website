import {
  BarChart,
  Bar,
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts'
export default function GradeChart({ counts }) {
  const data = counts.map((count, index) => ({
    label: ['0–<2', '2–<4', '4–<6', '6–<8', '8–10'][index],
    count,
  }))
  return (
    <>
      <div
        style={{ width: '100%', height: 260, minWidth: 0 }}
        aria-label="Phân bố điểm cao nhất của người nhận còn hiệu lực"
      >
        <ResponsiveContainer>
          <BarChart data={data} accessibilityLayer>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="label" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar
              dataKey="count"
              name="Người học"
              isAnimationActive={false}
              fill="var(--accent)"
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul>
        {data.map((row) => (
          <li key={row.label}>
            {row.label}: {row.count} người
          </li>
        ))}
      </ul>
    </>
  )
}
