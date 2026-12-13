import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts'
export default function ScoreChart({ rows }) {
  return (
    <>
      <div
        style={{ width: '100%', minWidth: 0, height: 260 }}
        aria-label="Biểu đồ điểm trung bình theo ngày UTC"
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} accessibilityLayer>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="day" />
            <YAxis domain={[0, 10]} />
            <Tooltip />
            <Line
              type="monotone"
              dataKey="average_score"
              name="Điểm trung bình"
              stroke="var(--accent)"
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <details>
        <summary>Dữ liệu biểu đồ (ngày UTC)</summary>
        <ul>
          {rows.map((row) => (
            <li key={row.day}>
              {row.day}: {row.average_score ?? '—'}/10 · {row.count} lượt
            </li>
          ))}
        </ul>
      </details>
    </>
  )
}
