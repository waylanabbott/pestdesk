import type { SupabaseClient } from "@supabase/supabase-js";

// One definition of every lead number shown on the Dashboard and Analytics
// pages. Both pages call getLeadMetrics and render what it returns.
//
// - Period: the last 30 days, today included, as calendar days in the
//   company's timezone. Total, booked, conversion and every chart use it.
// - A lead counts unless it is archived (archived is a soft delete). Every
//   other status counts, including unqualified and tracking.
// - Booked: counted leads whose status is "booked" now.
// - Conversion rate: booked / total, over the same leads.
// - New leads: the last 7 days against the 7 days before them.
// - Week (for visits): Sunday to Saturday around today, company timezone.

export const METRICS_PERIOD_DAYS = 30;
const DEFAULT_TIMEZONE = "America/Los_Angeles";
const PAGE_SIZE = 1000;

// Every status a counted lead can have, in pipeline order.
export const LEAD_STATUSES = [
  "tracking",
  "new",
  "qualified",
  "quoted",
  "sales_call",
  "booked",
  "handed_off",
  "lost",
  "unqualified",
] as const;

export const LEAD_STATUS_LABELS: Record<string, string> = {
  tracking: "Tracking",
  new: "New",
  qualified: "Qualified",
  quoted: "Quoted",
  sales_call: "Sales Call",
  booked: "Booked",
  handed_off: "Handed Off",
  lost: "Lost",
  unqualified: "Unqualified",
};

// The calendar day (YYYY-MM-DD) an instant falls on in the given timezone.
export function dayKey(date: Date | string, timezone: string | null | undefined): string {
  const options: Intl.DateTimeFormatOptions = { year: "numeric", month: "2-digit", day: "2-digit" };
  const value = typeof date === "string" ? new Date(date) : date;
  try {
    return new Intl.DateTimeFormat("en-CA", { ...options, timeZone: timezone || DEFAULT_TIMEZONE }).format(value);
  } catch {
    // An unrecognised timezone name saved on the company.
    return new Intl.DateTimeFormat("en-CA", { ...options, timeZone: DEFAULT_TIMEZONE }).format(value);
  }
}

export function shiftDay(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// Sunday to Saturday around the given day.
export function weekRange(todayKey: string): { start: string; end: string } {
  const [y, m, d] = todayKey.split("-").map(Number);
  const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const start = shiftDay(todayKey, -dayOfWeek);
  return { start, end: shiftDay(start, 6) };
}

export function formatDayLabel(key: string): string {
  return new Date(`${key}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

interface LeadRow {
  id: string;
  status: string;
  channel: string;
  pest_type: string | null;
  created_at: string;
}

export interface LeadMetrics {
  today: string;
  totalLeads: number;
  bookedLeads: number;
  conversionRate: number;
  leadsByDay: Array<{ date: string; count: number }>;
  leadsByStatus: Array<{ status: string; count: number }>;
  leadsByChannel: Array<{ channel: string; count: number }>;
  topPestTypes: Array<{ pest_type: string; count: number }>;
  newLeadsLast7: number;
  newLeadsPrior7: number;
  // Percent change, or null when the prior 7 days had no leads to compare to.
  newLeadsTrend: number | null;
  leads: Array<{ id: string; created_at: string }>;
}

function countBy<T>(items: T[], key: (item: T) => string | null): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const k = key(item);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return counts;
}

export async function getLeadMetrics(
  supabase: SupabaseClient,
  companyId: string,
  timezone: string | null | undefined
): Promise<LeadMetrics> {
  const today = dayKey(new Date(), timezone);
  const days: string[] = [];
  for (let i = METRICS_PERIOD_DAYS - 1; i >= 0; i--) days.push(shiftDay(today, -i));
  const inPeriod = new Set(days);

  // Fetch two extra days so the first local day is complete in any timezone;
  // rows are then kept or dropped by their local day.
  const since = new Date(Date.now() - (METRICS_PERIOD_DAYS + 2) * 86400000).toISOString();
  const rows: LeadRow[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("leads")
      .select("id, status, channel, pest_type, created_at")
      .eq("company_id", companyId)
      .neq("status", "archived")
      .gte("created_at", since)
      .order("created_at", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`Loading lead metrics failed: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }

  const leads = rows
    .map((row) => ({ ...row, day: dayKey(row.created_at, timezone) }))
    .filter((row) => inPeriod.has(row.day));

  const perDay = countBy(leads, (l) => l.day);
  const perStatus = countBy(leads, (l) => l.status);
  const totalLeads = leads.length;
  const bookedLeads = perStatus.get("booked") ?? 0;

  const last7 = new Set(days.slice(-7));
  const prior7 = new Set(days.slice(-14, -7));
  const newLeadsLast7 = leads.filter((l) => last7.has(l.day)).length;
  const newLeadsPrior7 = leads.filter((l) => prior7.has(l.day)).length;

  return {
    today,
    totalLeads,
    bookedLeads,
    conversionRate: totalLeads > 0 ? Math.round((bookedLeads / totalLeads) * 100) : 0,
    leadsByDay: days.map((date) => ({ date, count: perDay.get(date) ?? 0 })),
    leadsByStatus: LEAD_STATUSES.map((status) => ({ status, count: perStatus.get(status) ?? 0 })),
    leadsByChannel: [...countBy(leads, (l) => l.channel)]
      .map(([channel, count]) => ({ channel, count }))
      .sort((a, b) => b.count - a.count),
    topPestTypes: [...countBy(leads, (l) => l.pest_type)]
      .map(([pest_type, count]) => ({ pest_type, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
    newLeadsLast7,
    newLeadsPrior7,
    newLeadsTrend:
      newLeadsPrior7 > 0
        ? Math.round(((newLeadsLast7 - newLeadsPrior7) / newLeadsPrior7) * 100)
        : null,
    leads: leads.map(({ id, created_at }) => ({ id, created_at })),
  };
}
