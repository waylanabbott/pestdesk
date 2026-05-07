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

const COLORS = {
  blue: "oklch(0.65 0.2 260)",
  green: "oklch(0.7 0.18 150)",
  orange: "oklch(0.75 0.15 50)",
  purple: "oklch(0.6 0.2 310)",
  red: "oklch(0.7 0.15 20)",
};

const CHANNEL_COLORS: Record<string, string> = {
  chat: COLORS.blue,
  voice: COLORS.green,
  sms: COLORS.orange,
};

const PIE_COLORS = [COLORS.blue, COLORS.green, COLORS.orange];

const STATUS_COLORS = [
  COLORS.blue,
  COLORS.green,
  COLORS.orange,
  COLORS.purple,
  COLORS.red,
  COLORS.blue,
];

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

  const emptyMessage =
    "No data yet. Leads will appear here once your widget starts receiving conversations.";

  return (
    <div className="space-y-6">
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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Leads
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalLeads}</div>
            <p className="text-xs text-muted-foreground">This month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Booked
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{bookedLeads}</div>
            <p className="text-xs text-muted-foreground">
              Confirmed appointments
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Conversion Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{conversionRate}%</div>
            <p className="text-xs text-muted-foreground">Leads to booked</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Avg Response Time
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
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
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={formattedLeadsByDay}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12 }}
                  interval="preserveStartEnd"
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value) => [String(value), "Leads"]}
                  labelFormatter={(label) => String(label)}
                />
                <Bar
                  dataKey="count"
                  fill={COLORS.blue}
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
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={leadsByChannel}
                    dataKey="count"
                    nameKey="channel"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    innerRadius={50}
                    paddingAngle={2}
                    label={(props) => {
                      const { name, value, percent } = props as { name: string; value: number; percent: number };
                      return `${name} (${value}, ${(percent * 100).toFixed(0)}%)`;
                    }}
                  >
                    {leadsByChannel.map((entry, index) => (
                      <Cell
                        key={entry.channel}
                        fill={
                          CHANNEL_COLORS[entry.channel] ??
                          PIE_COLORS[index % PIE_COLORS.length]
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [String(value), String(name)]}
                  />
                </PieChart>
              </ResponsiveContainer>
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
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={topPestTypes} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                  <YAxis
                    dataKey="pest_type"
                    type="category"
                    tick={{ fontSize: 12 }}
                    width={100}
                  />
                  <Tooltip
                    formatter={(value) => [String(value), "Leads"]}
                  />
                  <Bar
                    dataKey="count"
                    fill={COLORS.green}
                    radius={[0, 4, 4, 0]}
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
      </div>

      {/* Row 4: Leads by status */}
      <Card>
        <CardHeader>
          <CardTitle>Leads by Status</CardTitle>
        </CardHeader>
        <CardContent>
          {leadsByStatus.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={leadsByStatus}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="status"
                  tick={{ fontSize: 12 }}
                  tickFormatter={(s: string) =>
                    s.charAt(0).toUpperCase() + s.slice(1).replace("_", " ")
                  }
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip
                  formatter={(value) => [String(value), "Leads"]}
                  labelFormatter={(label) => {
                    const s = String(label);
                    return s.charAt(0).toUpperCase() + s.slice(1).replace("_", " ");
                  }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {leadsByStatus.map((entry, index) => (
                    <Cell
                      key={entry.status}
                      fill={STATUS_COLORS[index % STATUS_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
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
