"use client";

import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CHART, CHART_TICK, CHART_TOOLTIP, accentStroke } from "./theme";

interface LeadsByDay {
  date: string;
  count: number;
}

interface PipelineStage {
  stage: string;
  count: number;
  color: string;
}

interface WorkStatusSlice {
  name: string;
  value: number;
  color: string;
}

export function LeadsChart({ data }: { data: LeadsByDay[] }) {
  return (
    <Card className="order-1 lg:order-none">
      <CardHeader>
        <CardTitle>Leads — Last 30 Days</CardTitle>
      </CardHeader>
      <CardContent>
        {data.every((d) => d.count === 0) ? (
          <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">
            No lead data yet
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={data}>
              <defs>
                <linearGradient id="leadGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CHART.green} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={CHART.green} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={CHART.grid}
                vertical={false}
              />
              <XAxis
                dataKey="date"
                tick={CHART_TICK}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={CHART_TICK}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                width={24}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP}
              />
              <Area
                type="monotone"
                dataKey="count"
                stroke={CHART.green}
                strokeWidth={2}
                fill="url(#leadGrad)"
                name="Leads"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export function PipelineChart({ data }: { data: PipelineStage[] }) {
  const hasData = data.some((d) => d.count > 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Lead Pipeline — Last 30 Days</CardTitle>
      </CardHeader>
      <CardContent>
        {!hasData ? (
          <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">
            No leads in pipeline yet
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={data} barCategoryGap="20%">
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={CHART.grid}
                vertical={false}
              />
              <XAxis
                dataKey="stage"
                // Every status keeps its label, angled so nine fit on a phone.
                interval={0}
                angle={-35}
                textAnchor="end"
                height={56}
                tick={CHART_TICK}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={CHART_TICK}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                width={24}
              />
              <Tooltip
                contentStyle={CHART_TOOLTIP}
              />
              <Bar dataKey="count" radius={[6, 6, 0, 0]} name="Leads">
                {data.map((entry, i) => (
                  <Cell key={i} fill={entry.color} stroke={accentStroke(entry.color)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

export function WorkStatusChart({ data }: { data: WorkStatusSlice[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Work Status</CardTitle>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <div className="flex h-[200px] items-center justify-center text-sm text-muted-foreground">
            No service plans yet
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <ResponsiveContainer width="100%" height={170}>
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={75}
                  innerRadius={40}
                  paddingAngle={2}
                >
                  {data.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} stroke={accentStroke(entry.color) ?? "var(--card)"} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [String(value), undefined]}
                  contentStyle={CHART_TOOLTIP}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
              {data.map((entry) => (
                <div key={entry.name} className="flex items-center gap-1.5">
                  <span
                    className="inline-block size-2.5 rounded-full"
                    style={{ backgroundColor: entry.color, outline: accentStroke(entry.color) ? `1px solid ${CHART.ink}` : undefined }}
                  />
                  <span className="text-muted-foreground">
                    {entry.name}{" "}
                    <span className="font-medium text-foreground tabular-nums">
                      {entry.value}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
