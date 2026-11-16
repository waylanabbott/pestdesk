"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  CHART,
  CHART_TICK,
  CHART_TOOLTIP,
  STAT_LABEL,
  accentStroke,
  statValue,
} from "@/components/dashboard/theme";

const CHANNEL_COLORS: Record<string, string> = {
  chat: CHART.green,
  voice: CHART.ink,
  sms: CHART.greenMid,
};

interface AnalyticsData {
  totalLeads: number;
  bookedLeads: number;
  conversionRate: number;
  avgResponseMinutes: number | null;
  leadsByDay: Array<{ date: string; count: number }>;
  leadsByChannel: Array<{ channel: string; count: number }>;
  leadsByStatus: Array<{ status: string; count: number }>;
  topPestTypes: Array<{ pest_type: string; count: number }>;
}

function formatMinutes(minutes: number | null): string {
  if (minutes === null) return "N/A";
  if (minutes < 1) return "<1 min";
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = Math.floor(minutes / 60);
  const remaining = Math.round(minutes % 60);
  return remaining > 0 ? `${hours}h ${remaining}m` : `${hours}h`;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function statusLabel(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1).replace("_", " ");
}

// Labelled bars sized to their data: one row per item, so a single item is a
// single thin bar and not a chart-high block.
function BarRows({
  rows,
}: {
  rows: Array<{ label: string; count: number; color: string }>;
}) {
  const max = Math.max(...rows.map((row) => row.count));
  return (
    <ul className="grid gap-3">
      {rows.map((row) => (
        <li
          key={row.label}
          className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_2rem] items-center gap-3 text-sm sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_2rem]"
        >
          <span className="truncate" title={row.label}>
            {row.label}
          </span>
          <span className="h-2 rounded-full bg-muted" aria-hidden="true">
            <span
              className="block h-full rounded-full"
              style={{
                width: `${(row.count / max) * 100}%`,
                backgroundColor: row.color,
                outline: accentStroke(row.color)
                  ? `1px solid ${CHART.ink}`
                  : undefined,
              }}
            />
          </span>
          <span className="text-right font-medium tabular-nums">
            {row.count}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function AnalyticsClient({ data }: { data: AnalyticsData }) {
  const {
    totalLeads,
    bookedLeads,
    conversionRate,
    avgResponseMinutes,
    leadsByDay,
    leadsByChannel,
    leadsByStatus,
    topPestTypes,
  } = data;

  const hasAnyLeads = totalLeads > 0;
  const hasLeadsByDay = leadsByDay.some((d) => d.count > 0);

  const formattedLeadsByDay = leadsByDay.map((d) => ({
    ...d,
    label: formatDate(d.date),
  }));

  const channelTotal = leadsByChannel.reduce((sum, c) => sum + c.count, 0);

  const emptyMessage =
    "No data yet. Leads will appear here once your widget starts receiving conversations.";

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
        <p className="text-sm text-muted-foreground">
          Lead performance and conversion metrics
        </p>
      </div>

      {!hasAnyLeads && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm text-muted-foreground">{emptyMessage}</p>
          </CardContent>
        </Card>
      )}

      {/* Row 1: Stat cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="gap-2">
          <CardHeader>
            <CardTitle className={STAT_LABEL}>
              Total Leads
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={statValue(totalLeads)}>{totalLeads}</div>
            <p className="text-xs text-muted-foreground">This month</p>
          </CardContent>
        </Card>

        <Card className="gap-2">
          <CardHeader>
            <CardTitle className={STAT_LABEL}>
              Booked
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={statValue(bookedLeads)}>{bookedLeads}</div>
            <p className="text-xs text-muted-foreground">
              Confirmed appointments
            </p>
          </CardContent>
        </Card>

        <Card className="gap-2">
          <CardHeader>
            <CardTitle className={STAT_LABEL}>
              Conversion Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={statValue(conversionRate)}>{conversionRate}%</div>
            <p className="text-xs text-muted-foreground">Leads to booked</p>
          </CardContent>
        </Card>

        <Card className="gap-2">
          <CardHeader>
            <CardTitle className={STAT_LABEL}>
              Avg Response Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={statValue(formatMinutes(avgResponseMinutes))}>
              {formatMinutes(avgResponseMinutes)}
            </div>
            <p className="text-xs text-muted-foreground">
              Lead to first response
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Leads by day */}
      <Card>
        <CardHeader>
          <CardTitle>Leads by Day</CardTitle>
        </CardHeader>
        <CardContent>
          {hasLeadsByDay ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={formattedLeadsByDay}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={CHART.grid}
                  vertical={false}
                />
                <XAxis
                  dataKey="label"
                  tick={CHART_TICK}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  allowDecimals={false}
                  tick={CHART_TICK}
                  axisLine={false}
                  tickLine={false}
                  width={24}
                />
                <Tooltip
                  formatter={(value) => [String(value), "Leads"]}
                  labelFormatter={(label) => String(label)}
                  contentStyle={CHART_TOOLTIP}
                  cursor={{ fill: "var(--muted)" }}
                />
                <Bar
                  dataKey="count"
                  fill={CHART.green}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="py-12 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Row 3: Channel pie chart + Pest types bar chart */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Leads by Channel</CardTitle>
          </CardHeader>
          <CardContent>
            {leadsByChannel.length > 0 ? (
              <div className="flex flex-col items-center">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={leadsByChannel}
                      dataKey="count"
                      nameKey="channel"
                      cx="50%"
                      cy="50%"
                      outerRadius={85}
                      innerRadius={48}
                      paddingAngle={2}
                    >
                      {leadsByChannel.map((entry) => (
                        <Cell
                          key={entry.channel}
                          fill={CHANNEL_COLORS[entry.channel] ?? CHART.muted}
                          stroke="var(--card)"
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value, name) => [String(value), String(name)]}
                      contentStyle={CHART_TOOLTIP}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
                  {leadsByChannel.map((entry) => (
                    <div key={entry.channel} className="flex items-center gap-1.5">
                      <span
                        className="inline-block size-2.5 rounded-full"
                        style={{
                          backgroundColor:
                            CHANNEL_COLORS[entry.channel] ?? CHART.muted,
                        }}
                      />
                      <span className="text-muted-foreground">
                        {entry.channel}{" "}
                        <span className="font-medium text-foreground tabular-nums">
                          {entry.count}, {((entry.count / channelTotal) * 100).toFixed(0)}%
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">
                {emptyMessage}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Pest Types</CardTitle>
          </CardHeader>
          <CardContent>
            {topPestTypes.length > 0 ? (
              <BarRows
                rows={topPestTypes.map((p) => ({
                  label: p.pest_type,
                  count: p.count,
                  color: CHART.green,
                }))}
              />
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">
                {emptyMessage}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 4: Leads by status */}
      <Card>
        <CardHeader>
          <CardTitle>Leads by Status</CardTitle>
        </CardHeader>
        <CardContent>
          {leadsByStatus.length > 0 ? (
            <BarRows
              rows={leadsByStatus.map((entry) => ({
                label: statusLabel(entry.status),
                count: entry.count,
                color: entry.status === "booked" ? CHART.accent : CHART.green,
              }))}
            />
          ) : (
            <p className="py-12 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
