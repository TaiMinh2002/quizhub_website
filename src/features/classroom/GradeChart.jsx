import { useId } from 'react'
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  LabelList,
} from 'recharts'

export default function GradeChart({ counts }) {
  const gradient = useId()
  const data = counts.map((count, index) => ({
    label: ['0–<2', '2–<4', '4–<6', '6–<8', '8–10'][index],
    count,
  }))
  return (
    <>
      <div
        className="grade-chart"
        role="group"
        aria-label="Số người theo khoảng điểm cao nhất"
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            accessibilityLayer
            margin={{ top: 24, right: 6, bottom: 0, left: 0 }}
          >
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#49acff" />
                <stop offset="100%" stopColor="#175de7" />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="4 5"
              stroke="var(--line)"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              interval={0}
              tickMargin={10}
              tickLine={false}
              axisLine={false}
              stroke="var(--muted)"
            />
            <YAxis
              allowDecimals={false}
              width={24}
              tickLine={false}
              axisLine={false}
              stroke="var(--muted)"
            />
            <Tooltip
              cursor={{ fill: 'var(--soft)' }}
              contentStyle={{
                color: 'var(--text)',
                background: 'var(--surface)',
                border: '1px solid var(--line)',
                borderRadius: 10,
              }}
              itemStyle={{ color: 'var(--accent)' }}
            />
            <Bar
              dataKey="count"
              name="Người học"
              isAnimationActive={false}
              radius={[7, 7, 0, 0]}
              maxBarSize={48}
              fill={`url(#${gradient})`}
            >
              <LabelList
                dataKey="count"
                position="top"
                fill="var(--text)"
                fontWeight={600}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <ul className="sr-only" aria-label="Dữ liệu phân bố điểm">
        {data.map((row) => (
          <li key={row.label}>
            {row.label} điểm, {row.count} người
          </li>
        ))}
      </ul>
    </>
  )
}
