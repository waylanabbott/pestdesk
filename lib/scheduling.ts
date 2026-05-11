import { createServiceClient } from "./supabase/server";
export { calculateNextServiceDate, formatDateStr, describeRecurrence } from "./recurrence";
export type { RecurrencePlan } from "./recurrence";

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

export async function checkServiceArea(
  companyId: string,
  zipCode: string
): Promise<{ inArea: boolean; reason: string }> {
  const supabase = createServiceClient();

  const { data: zones } = await supabase
    .from("route_zones")
    .select("zip_codes")
    .eq("company_id", companyId);

  const allZoneZips = (zones ?? []).flatMap((z: { zip_codes: string[] }) => z.zip_codes);

  if (allZoneZips.length > 0) {
    if (allZoneZips.includes(zipCode)) {
      return { inArea: true, reason: "" };
    }
    return {
      inArea: false,
      reason: `Zip code ${zipCode} is outside the service area. We don't service that area.`,
    };
  }

  const { data: company } = await supabase
    .from("companies")
    .select("service_area")
    .eq("id", companyId)
    .single();

  const serviceAreaText = company?.service_area ?? "";
  const zipsInText = serviceAreaText.match(/\b\d{5}\b/g) ?? [];

  if (zipsInText.length > 0 && !zipsInText.includes(zipCode)) {
    return {
      inArea: false,
      reason: `Zip code ${zipCode} is outside the service area. We don't service that area.`,
    };
  }

  return { inArea: true, reason: "" };
}

export async function suggestAppointment(
  companyId: string,
  zipCode: string
): Promise<ScheduleSuggestion> {
  const supabase = createServiceClient();

  // Hard-block zip codes outside the service area
  const areaCheck = await checkServiceArea(companyId, zipCode);
  if (!areaCheck.inArea) {
    return {
      zip_code: zipCode,
      zone: null,
      windows: [],
      message: areaCheck.reason,
    };
  }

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
