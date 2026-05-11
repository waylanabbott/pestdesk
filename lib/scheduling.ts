import { createServiceClient } from "./supabase/server";

/* ── Recurrence Pattern Helpers ──────────────────────────────────── */

export interface RecurrencePlan {
  interval: string;
  recurrence_type: string | null;
  recurrence_day: number | null;
  recurrence_week: number | null;
}

const INTERVAL_MONTHS: Record<string, number> = {
  monthly: 1,
  bi_monthly: 2,
  quarterly: 3,
  semi_annual: 6,
  annual: 12,
};

const RECURRENCE_DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const RECURRENCE_WEEK_NAMES = ["", "first", "second", "third", "fourth", "last"];

export function describeRecurrence(plan: RecurrencePlan): string {
  const intervalLabel =
    plan.interval === "monthly"
      ? "every month"
      : plan.interval === "bi_monthly"
        ? "every other month"
        : plan.interval === "quarterly"
          ? "every quarter"
          : plan.interval === "semi_annual"
            ? "every 6 months"
            : "every year";

  if (plan.recurrence_type === "day_of_week" && plan.recurrence_day != null && plan.recurrence_week != null) {
    const weekLabel = RECURRENCE_WEEK_NAMES[plan.recurrence_week] ?? `week ${plan.recurrence_week}`;
    const dayLabel = RECURRENCE_DAY_NAMES[plan.recurrence_day] ?? `day ${plan.recurrence_day}`;
    return `${weekLabel} ${dayLabel}, ${intervalLabel}`;
  }

  if (plan.recurrence_type === "day_of_month" && plan.recurrence_day != null) {
    const suffix =
      plan.recurrence_day === 1 || plan.recurrence_day === 21 || plan.recurrence_day === 31
        ? "st"
        : plan.recurrence_day === 2 || plan.recurrence_day === 22
          ? "nd"
          : plan.recurrence_day === 3 || plan.recurrence_day === 23
            ? "rd"
            : "th";
    return `the ${plan.recurrence_day}${suffix}, ${intervalLabel}`;
  }

  return intervalLabel;
}

function getNthWeekdayOfMonth(year: number, month: number, dayOfWeek: number, weekNum: number): Date {
  if (weekNum === 5) {
    const lastDay = new Date(year, month + 1, 0);
    const diff = (lastDay.getDay() - dayOfWeek + 7) % 7;
    lastDay.setDate(lastDay.getDate() - diff);
    return lastDay;
  }

  const first = new Date(year, month, 1);
  const firstDayOfWeek = first.getDay();
  let dayOffset = (dayOfWeek - firstDayOfWeek + 7) % 7;
  dayOffset += (weekNum - 1) * 7;
  return new Date(year, month, 1 + dayOffset);
}

export function calculateNextServiceDate(
  plan: RecurrencePlan,
  fromDate: Date | string
): Date {
  const from = typeof fromDate === "string" ? new Date(fromDate + "T12:00:00") : new Date(fromDate);
  const months = INTERVAL_MONTHS[plan.interval] ?? 1;

  let targetYear = from.getFullYear();
  let targetMonth = from.getMonth() + months;
  if (targetMonth > 11) {
    targetYear += Math.floor(targetMonth / 12);
    targetMonth = targetMonth % 12;
  }

  if (plan.recurrence_type === "day_of_week" && plan.recurrence_day != null && plan.recurrence_week != null) {
    const result = getNthWeekdayOfMonth(targetYear, targetMonth, plan.recurrence_day, plan.recurrence_week);
    if (result.getMonth() !== targetMonth) {
      return getNthWeekdayOfMonth(
        targetMonth === 11 ? targetYear + 1 : targetYear,
        targetMonth === 11 ? 0 : targetMonth + 1,
        plan.recurrence_day,
        plan.recurrence_week
      );
    }
    return result;
  }

  if (plan.recurrence_type === "day_of_month" && plan.recurrence_day != null) {
    const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const day = Math.min(plan.recurrence_day, daysInMonth);
    return new Date(targetYear, targetMonth, day);
  }

  return new Date(targetYear, targetMonth, from.getDate());
}

export function formatDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

interface RouteZone {
  id: string;
  name: string;
  zip_codes: string[];
  schedule_days: number[]; // 0=Sun, 1=Mon...6=Sat
  week_type: "every" | "odd" | "even";
}

interface SuggestedWindow {
  date: string; // YYYY-MM-DD
  day_name: string;
  start: string; // HH:MM
  end: string; // HH:MM
  display: string; // "Tomorrow (Thursday) between 10 AM – 12 PM"
  reason: string; // "We'll be in your area" or "Earliest available"
  zone_name: string;
}

export interface ScheduleSuggestion {
  zip_code: string;
  zone: string | null;
  windows: SuggestedWindow[];
  message: string;
}

function getWeekOfMonth(date: Date): number {
  return Math.ceil(date.getDate() / 7);
}

function isOddWeek(date: Date): boolean {
  return getWeekOfMonth(date) % 2 === 1;
}

function dayMatchesZone(date: Date, zone: RouteZone): boolean {
  const dayOfWeek = date.getDay();
  if (!zone.schedule_days.includes(dayOfWeek)) return false;

  if (zone.week_type === "every") return true;
  if (zone.week_type === "odd") return isOddWeek(date);
  if (zone.week_type === "even") return !isOddWeek(date);
  return false;
}

function formatTimeDisplay(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour = h > 12 ? h - 12 : h === 0 ? 12 : h;
  return m === 0 ? `${hour} ${period}` : `${hour}:${m.toString().padStart(2, "0")} ${period}`;
}

function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + minutes;
  const newH = Math.floor(total / 60);
  const newM = total % 60;
  return `${newH.toString().padStart(2, "0")}:${newM.toString().padStart(2, "0")}`;
}

function dayName(date: Date): string {
  return date.toLocaleDateString("en-US", { weekday: "long" });
}

function relativeDayLabel(date: Date): string {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diff = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return dayName(date);
}

export async function suggestAppointment(
  companyId: string,
  zipCode: string
): Promise<ScheduleSuggestion> {
  const supabase = createServiceClient();

  // Load company service hours
  const { data: company } = await supabase
    .from("companies")
    .select("service_start_time, service_end_time, appointment_window_minutes")
    .eq("id", companyId)
    .single();

  const startTime = company?.service_start_time ?? "08:00";
  const endTime = company?.service_end_time ?? "17:00";
  const windowMinutes = company?.appointment_window_minutes ?? 120;

  // Load route zones for this company
  const { data: zones } = await supabase
    .from("route_zones")
    .select("*")
    .eq("company_id", companyId);

  // Find zone matching this zip code
  const matchingZone = (zones ?? []).find((z: RouteZone) =>
    z.zip_codes.includes(zipCode)
  );

  // Look ahead 14 days
  const windows: SuggestedWindow[] = [];
  const now = new Date();

  for (let dayOffset = 1; dayOffset <= 14 && windows.length < 3; dayOffset++) {
    const candidateDate = new Date(now);
    candidateDate.setDate(candidateDate.getDate() + dayOffset);

    const dayOfWeek = candidateDate.getDay();
    // Skip weekends if no zone config (default behavior)
    if (!matchingZone && (dayOfWeek === 0 || dayOfWeek === 6)) continue;

    // If we have a zone, only schedule on zone days
    if (matchingZone && !dayMatchesZone(candidateDate, matchingZone)) continue;

    const dateStr = candidateDate.toISOString().split("T")[0];

    // Check existing appointments on this date in this zip area
    const dayStart = `${dateStr}T00:00:00`;
    const dayEnd = `${dateStr}T23:59:59`;

    const appointmentQuery = supabase
      .from("appointments")
      .select("scheduled_at, duration_minutes, address")
      .eq("company_id", companyId)
      .eq("status", "scheduled")
      .gte("scheduled_at", dayStart)
      .lte("scheduled_at", dayEnd);

    const { data: existingAppts } = await appointmentQuery;

    // Find appointments in the same zip code area
    const sameAreaAppts = (existingAppts ?? []).filter((a) => {
      if (!a.address) return false;
      return a.address.includes(zipCode);
    });

    if (sameAreaAppts.length > 0) {
      // Cluster around existing appointments — suggest a window near them
      const apptTimes = sameAreaAppts.map((a) => {
        const d = new Date(a.scheduled_at);
        return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
      });
      apptTimes.sort();

      // Center the window around the median appointment
      const medianTime = apptTimes[Math.floor(apptTimes.length / 2)];
      const [mH, mM] = medianTime.split(":").map(Number);
      const centerMinutes = mH * 60 + mM;
      const halfWindow = Math.floor(windowMinutes / 2);
      const rawStart = centerMinutes - halfWindow;
      const rawEnd = centerMinutes + halfWindow;

      // Clamp to service hours
      const [sH, sM] = startTime.split(":").map(Number);
      const [eH, eM] = endTime.split(":").map(Number);
      const serviceStart = sH * 60 + sM;
      const serviceEnd = eH * 60 + eM;

      const clampedStart = Math.max(rawStart, serviceStart);
      const clampedEnd = Math.min(rawEnd, serviceEnd);

      const wStart = `${Math.floor(clampedStart / 60).toString().padStart(2, "0")}:${(clampedStart % 60).toString().padStart(2, "0")}`;
      const wEnd = `${Math.floor(clampedEnd / 60).toString().padStart(2, "0")}:${(clampedEnd % 60).toString().padStart(2, "0")}`;

      windows.push({
        date: dateStr,
        day_name: dayName(candidateDate),
        start: wStart,
        end: wEnd,
        display: `${relativeDayLabel(candidateDate)} (${dayName(candidateDate)}) between ${formatTimeDisplay(wStart)} – ${formatTimeDisplay(wEnd)}`,
        reason: "We'll be in your area",
        zone_name: matchingZone?.name ?? "",
      });
    } else {
      // No existing appointments — suggest earliest window
      windows.push({
        date: dateStr,
        day_name: dayName(candidateDate),
        start: startTime,
        end: addMinutes(startTime, windowMinutes),
        display: `${relativeDayLabel(candidateDate)} (${dayName(candidateDate)}) between ${formatTimeDisplay(startTime)} – ${formatTimeDisplay(addMinutes(startTime, windowMinutes))}`,
        reason: "Earliest available",
        zone_name: matchingZone?.name ?? "",
      });
    }
  }

  if (windows.length === 0) {
    return {
      zip_code: zipCode,
      zone: matchingZone?.name ?? null,
      windows: [],
      message: "No available appointments in the next 2 weeks for this area. Please collect contact info and hand off to a representative.",
    };
  }

  const inArea = windows.some((w) => w.reason === "We'll be in your area");
  let message: string;
  if (inArea) {
    message = `Found ${windows.length} option(s) when we'll already be in the ${matchingZone?.name ?? zipCode} area. Suggest these windows — the customer gets faster service and the route stays efficient.`;
  } else {
    message = `Found ${windows.length} available window(s). No existing appointments nearby, so these are the earliest openings.`;
  }

  return {
    zip_code: zipCode,
    zone: matchingZone?.name ?? null,
    windows,
    message,
  };
}
