import { useId } from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts'
export default function ScoreChart({ rows }) {
  const gradient = useId()
  return (
    <>
      <div
        className="score-chart"
        role="group"
        aria-label="Biểu đồ điểm trung bình theo ngày UTC"
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={rows}
            accessibilityLayer
            margin={{ top: 14, right: 20, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor="var(--accent)"
                  stopOpacity={0.27}
                />
                <stop
                  offset="100%"
                  stopColor="var(--accent)"
                  stopOpacity={0.01}
                />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="var(--line)"
              strokeDasharray="4 5"
              vertical={false}
            />
            <XAxis
              dataKey="day"
              stroke="var(--muted)"
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              tickFormatter={(day) =>
                day.slice(5).split('-').reverse().join('/')
              }
            />
            <YAxis
              domain={[0, 10]}
              ticks={[0, 2, 4, 6, 8, 10]}
              width={30}
              stroke="var(--muted)"
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              contentStyle={{
                background: 'var(--surface)',
                borderColor: 'var(--line)',
                borderRadius: 10,
              }}
            />
            <Area
              type="monotone"
              dataKey="average_score"
              name="Điểm trung bình"
              strokeWidth={3}
              stroke="var(--accent)"
              fill={`url(#${gradient})`}
              dot={
                rows.length < 20
                  ? { r: 4, fill: 'var(--surface)', strokeWidth: 2 }
                  : false
              }
              connectNulls={false}
              isAnimationActive={false}
            />
          </AreaChart>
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
