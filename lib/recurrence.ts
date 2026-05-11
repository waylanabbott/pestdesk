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
