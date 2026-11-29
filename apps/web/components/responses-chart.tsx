"use client"

import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { format } from "date-fns"

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "~/components/ui/chart"

const chartConfig = {
  count: { label: "Responses", color: "var(--chart-1)" },
} satisfies ChartConfig

// "YYYY-MM-DD" → local date (avoids the UTC shift of `new Date("YYYY-MM-DD")`).
function parseDay(value: string) {
  const [y, m, d] = value.split("-").map(Number)
  return new Date(y!, (m ?? 1) - 1, d ?? 1)
}

/** Single-series area chart of responses per day. The card title names the series, so no legend. */
export function ResponsesChart({ data }: { data: { date: string; count: number }[] }) {
  return (
    <ChartContainer config={chartConfig} className="aspect-auto h-[240px] w-full">
      <AreaChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
        <defs>
          <linearGradient id="fillResponses" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-count)" stopOpacity={0.35} />
            <stop offset="95%" stopColor="var(--color-count)" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} strokeOpacity={0.5} />
        <XAxis
          dataKey="date"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={32}
          tickFormatter={(value: string) => format(parseDay(value), "d MMM")}
        />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} tickMargin={4} />
        <ChartTooltip
          cursor={{ strokeDasharray: "3 3" }}
          content={
            <ChartTooltipContent
              indicator="dot"
              labelFormatter={(value) => format(parseDay(String(value)), "EEE, d MMM yyyy")}
            />
          }
        />
        <Area
          dataKey="count"
          type="monotone"
          fill="url(#fillResponses)"
          stroke="var(--color-count)"
          strokeWidth={2}
          activeDot={{ r: 4 }}
        />
      </AreaChart>
    </ChartContainer>
  )
}
