"use client"

import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts"
import { CHART_COLORS } from "@/lib/mock/data"

const axisProps = {
  tick: { fontSize: 11, fill: "currentColor" },
  tickLine: false,
  axisLine: false,
} as const

const tooltipStyle = {
  borderRadius: 8,
  border: "1px solid var(--border)",
  background: "var(--card)",
  fontSize: 12,
}

interface SeriesKey {
  key: string
  label?: string
  color?: string
}

/** Linha de tendência (1+ séries). */
export function TrendLine({
  data,
  xKey,
  series,
  height = 260,
  currency = false,
}: {
  data: any[]
  xKey: string
  series: SeriesKey[]
  height?: number
  currency?: boolean
}) {
  return (
    <ResponsiveContainer width="100%" height={height} className="text-muted-foreground">
      <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
        <XAxis dataKey={xKey} {...axisProps} />
        <YAxis {...axisProps} width={48} tickFormatter={(v) => (currency ? `${Math.round(v / 1000)}k` : `${v}`)} />
        <Tooltip contentStyle={tooltipStyle} />
        {series.length > 1 ? <Legend wrapperStyle={{ fontSize: 12 }} /> : null}
        {series.map((s, i) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label || s.key}
            stroke={s.color || CHART_COLORS[i % CHART_COLORS.length]}
            strokeWidth={2}
            dot={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}

/** Área (bom p/ funil/volume). */
export function AreaTrend({
  data,
  xKey,
  series,
  height = 260,
}: {
  data: any[]
  xKey: string
  series: SeriesKey[]
  height?: number
}) {
  return (
    <ResponsiveContainer width="100%" height={height} className="text-muted-foreground">
      <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <defs>
          {series.map((s, i) => {
            const color = s.color || CHART_COLORS[i % CHART_COLORS.length]
            return (
              <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.35} />
                <stop offset="95%" stopColor={color} stopOpacity={0.02} />
              </linearGradient>
            )
          })}
        </defs>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
        <XAxis dataKey={xKey} {...axisProps} />
        <YAxis {...axisProps} width={40} />
        <Tooltip contentStyle={tooltipStyle} />
        {series.map((s, i) => {
          const color = s.color || CHART_COLORS[i % CHART_COLORS.length]
          return (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label || s.key}
              stroke={color}
              strokeWidth={2}
              fill={`url(#grad-${s.key})`}
            />
          )
        })}
      </AreaChart>
    </ResponsiveContainer>
  )
}

/** Barras (vertical por padrão, horizontal com layout="vertical"). */
export function Bars({
  data,
  xKey,
  series,
  height = 260,
  horizontal = false,
  stacked = false,
}: {
  data: any[]
  xKey: string
  series: SeriesKey[]
  height?: number
  horizontal?: boolean
  stacked?: boolean
}) {
  return (
    <ResponsiveContainer width="100%" height={height} className="text-muted-foreground">
      <BarChart
        data={data}
        layout={horizontal ? "vertical" : "horizontal"}
        margin={{ top: 8, right: 12, left: horizontal ? 8 : 0, bottom: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" vertical={horizontal} horizontal={!horizontal} stroke="var(--border)" />
        {horizontal ? (
          <>
            <XAxis type="number" {...axisProps} />
            <YAxis type="category" dataKey={xKey} {...axisProps} width={110} />
          </>
        ) : (
          <>
            <XAxis dataKey={xKey} {...axisProps} />
            <YAxis {...axisProps} width={40} />
          </>
        )}
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)", opacity: 0.4 }} />
        {series.length > 1 ? <Legend wrapperStyle={{ fontSize: 12 }} /> : null}
        {series.map((s, i) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.label || s.key}
            stackId={stacked ? "a" : undefined}
            fill={s.color || CHART_COLORS[i % CHART_COLORS.length]}
            radius={stacked ? 0 : [4, 4, 0, 0]}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Donut/Pizza. data = [{name, value}]. */
export function Donut({
  data,
  height = 260,
  colors = CHART_COLORS,
  innerRadius = 55,
  outerRadius = 90,
}: {
  data: { name: string; value: number }[]
  height?: number
  colors?: string[]
  innerRadius?: number
  outerRadius?: number
}) {
  return (
    <ResponsiveContainer width="100%" height={height} className="text-muted-foreground">
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={innerRadius} outerRadius={outerRadius} paddingAngle={2}>
          {data.map((_, i) => (
            <Cell key={i} fill={colors[i % colors.length]} />
          ))}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  )
}
