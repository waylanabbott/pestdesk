import { google, calendar_v3 } from "googleapis";
import { createServiceClient } from "./supabase/server";
import { signState } from "./oauth-state";

interface CalendarToken {
  access_token: string;
  refresh_token: string;
  expiry_date: number;
}

interface CalendarClientResult {
  calendar: calendar_v3.Calendar;
  tokenRefreshed: boolean;
  newToken: CalendarToken | null;
}

function createOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

// ---------------------------------------------------------------------------
// OAuth helpers (used by /api/calendar/connect and /api/calendar/callback)
// ---------------------------------------------------------------------------

export function getAuthUrl(companyId: string) {
  const oauth2 = createOAuth2Client();
  return oauth2.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: [
      "https://www.googleapis.com/auth/calendar.readonly",
      "https://www.googleapis.com/auth/calendar.events",
    ],
    state: signState(companyId),
  });
}

export async function exchangeCode(code: string) {
  const oauth2 = createOAuth2Client();
  const { tokens } = await oauth2.getToken(code);
  return tokens;
}

export async function getPrimaryCalendarId(
  tokens: Record<string, unknown>
): Promise<string> {
  const oauth2 = createOAuth2Client();
  oauth2.setCredentials(tokens);
  const cal = google.calendar({ version: "v3", auth: oauth2 });
  const res = await cal.calendarList.list();
  const primary = res.data.items?.find((c) => c.primary);
  return primary?.id ?? "primary";
}

export async function getCalendarClient(
  token: CalendarToken
): Promise<CalendarClientResult> {
  const oauth2Client = createOAuth2Client();
  oauth2Client.setCredentials({
    access_token: token.access_token,
    refresh_token: token.refresh_token,
    expiry_date: token.expiry_date,
  });

  let tokenRefreshed = false;
  let newToken: CalendarToken | null = null;

  oauth2Client.on("tokens", (tokens) => {
    tokenRefreshed = true;
    newToken = {
      access_token: tokens.access_token ?? token.access_token,
      refresh_token: tokens.refresh_token ?? token.refresh_token,
      expiry_date: tokens.expiry_date ?? token.expiry_date,
    };
  });

  // Force a refresh if the token is expired or about to expire (within 5 min)
  if (token.expiry_date < Date.now() + 5 * 60 * 1000) {
    const { credentials } = await oauth2Client.refreshAccessToken();
    oauth2Client.setCredentials(credentials);
    if (!tokenRefreshed) {
      tokenRefreshed = true;
      newToken = {
        access_token: credentials.access_token ?? token.access_token,
        refresh_token: credentials.refresh_token ?? token.refresh_token,
        expiry_date: credentials.expiry_date ?? token.expiry_date,
      };
    }
  }

  const calendar = google.calendar({ version: "v3", auth: oauth2Client });
  return { calendar, tokenRefreshed, newToken };
}

export async function getAvailableSlots(
  companyId: string,
  date: string
): Promise<{ start: string; end: string }[]> {
  const supabase = createServiceClient();

  const { data: company, error } = await supabase
    .from("companies")
    .select("google_calendar_token, timezone")
    .eq("id", companyId)
    .single();

  if (error || !company?.google_calendar_token) {
    return [];
  }

  const token = company.google_calendar_token as CalendarToken;
  const tz = (company.timezone as string) ?? "America/Los_Angeles";

  let client: CalendarClientResult;
  try {
    client = await getCalendarClient(token);
  } catch (err) {
    console.error("[calendar] Token refresh failed:", err);
    return [];
  }

  const { calendar, tokenRefreshed, newToken } = client;

  // Persist refreshed token
  if (tokenRefreshed && newToken) {
    await supabase
      .from("companies")
      .update({ google_calendar_token: newToken })
      .eq("id", companyId);
  }

  // Business hours: 8am–6pm in the company's timezone
  // Compute UTC offset for the given date in the company timezone
  const refDate = new Date(new Date(`${date}T12:00:00Z`).toLocaleString("en-US", { timeZone: tz }));
  const utcRef = new Date(`${date}T12:00:00Z`);
  const tzOffsetMs = refDate.getTime() - utcRef.getTime();
  const tzOffsetMin = Math.round(tzOffsetMs / 60000);
  const sign = tzOffsetMin >= 0 ? "+" : "-";
  const absH = String(Math.floor(Math.abs(tzOffsetMin) / 60)).padStart(2, "0");
  const absM = String(Math.abs(tzOffsetMin) % 60).padStart(2, "0");
  const tzSuffix = `${sign}${absH}:${absM}`;

  let events: calendar_v3.Schema$Event[] = [];
  try {
    const res = await calendar.events.list({
      calendarId: "primary",
      timeMin: `${date}T08:00:00${tzSuffix}`,
      timeMax: `${date}T18:00:00${tzSuffix}`,
      timeZone: tz,
      singleEvents: true,
      orderBy: "startTime",
    });
    events = res.data.items ?? [];
  } catch (err) {
    console.error("[calendar] Failed to list events:", err);
    return [];
  }

  // Build list of busy intervals as hour values in company timezone
  // Google returns event times in the requested timezone when timeZone is set
  const busy: { startHour: number; endHour: number }[] = events
    .filter((e) => e.start?.dateTime && e.end?.dateTime)
    .map((e) => {
      const s = new Date(e.start!.dateTime!);
      const eEnd = new Date(e.end!.dateTime!);
      // Extract hour in company timezone
      const startHour = Number(
        s.toLocaleString("en-US", { timeZone: tz, hour: "numeric", hour12: false })
      );
      const startMin = Number(
        s.toLocaleString("en-US", { timeZone: tz, minute: "numeric" })
      );
      const endHour = Number(
        eEnd.toLocaleString("en-US", { timeZone: tz, hour: "numeric", hour12: false })
      );
      const endMin = Number(
        eEnd.toLocaleString("en-US", { timeZone: tz, minute: "numeric" })
      );
      return {
        startHour: startHour + startMin / 60,
        endHour: endHour + endMin / 60,
      };
    });

  // Generate 1-hour slots from 8am to 6pm in company timezone
  const slots: { start: string; end: string }[] = [];

  for (let hour = 8; hour < 18; hour++) {
    const slotStartHour = hour;
    const slotEndHour = hour + 1;

    const overlaps = busy.some(
      (b) => b.startHour < slotEndHour && b.endHour > slotStartHour
    );

    if (!overlaps) {
      const slotStart = `${date}T${hour.toString().padStart(2, "0")}:00:00`;
      const slotEnd = `${date}T${(hour + 1).toString().padStart(2, "0")}:00:00`;
      slots.push({ start: slotStart, end: slotEnd });
    }
  }

  return slots;
}

export async function bookSlot(
  companyId: string,
  slot: { start: string; end: string },
  leadDetails: {
    name: string;
    phone?: string;
    email?: string;
    address: string;
    service: string;
  }
): Promise<string | null> {
  const supabase = createServiceClient();

  const { data: company, error } = await supabase
    .from("companies")
    .select("google_calendar_token, name, timezone")
    .eq("id", companyId)
    .single();

  if (error || !company?.google_calendar_token) {
    return null;
  }

  const token = company.google_calendar_token as CalendarToken;

  let client: CalendarClientResult;
  try {
    client = await getCalendarClient(token);
  } catch {
    return null;
  }

  const { calendar, tokenRefreshed, newToken } = client;

  if (tokenRefreshed && newToken) {
    await supabase
      .from("companies")
      .update({ google_calendar_token: newToken })
      .eq("id", companyId);
  }

  const tz = (company.timezone as string) ?? "America/Los_Angeles";

  try {
    const description = [
      `Service: ${leadDetails.service}`,
      `Customer: ${leadDetails.name}`,
      leadDetails.phone ? `Phone: ${leadDetails.phone}` : null,
      `Address: ${leadDetails.address}`,
      `\nBooked via PestDesk AI`,
    ]
      .filter(Boolean)
      .join("\n");

    const requestBody: calendar_v3.Schema$Event = {
      summary: `${leadDetails.service} — ${leadDetails.name}`,
      description,
      start: { dateTime: slot.start, timeZone: tz },
      end: { dateTime: slot.end, timeZone: tz },
      location: leadDetails.address,
    };

    if (leadDetails.email) {
      requestBody.attendees = [
        { email: leadDetails.email, displayName: leadDetails.name },
      ];
    }

    const res = await calendar.events.insert({
      calendarId: "primary",
      sendUpdates: leadDetails.email ? "all" : "none",
      requestBody,
    });

    return res.data.id ?? null;
  } catch {
    return null;
  }
}

export async function syncVisitToCalendar(
  companyId: string,
  visit: {
    id: string;
    scheduled_date: string;
    scheduled_time_slot: string | null;
    customer_name: string;
    service_name: string;
    address: string;
    assigned_tech: string | null;
    duration_minutes?: number;
  }
): Promise<string | null> {
  const supabase = createServiceClient();

  const { data: company } = await supabase
    .from("companies")
    .select("google_calendar_token, name, timezone")
    .eq("id", companyId)
    .single();

  if (!company?.google_calendar_token) return null;

  const token = company.google_calendar_token as CalendarToken;
  let client: CalendarClientResult;
  try {
    client = await getCalendarClient(token);
  } catch {
    return null;
  }

  const { calendar, tokenRefreshed, newToken } = client;
  if (tokenRefreshed && newToken) {
    await supabase
      .from("companies")
      .update({ google_calendar_token: newToken })
      .eq("id", companyId);
  }

  const tz = (company.timezone as string) ?? "America/Los_Angeles";
  const time = visit.scheduled_time_slot ?? "08:00";
  const dur = visit.duration_minutes ?? 60;

  const [h, m] = time.split(":").map(Number);
  const totalMin = h * 60 + m + dur;
  const endH = Math.floor(totalMin / 60) % 24;
  const endM = totalMin % 60;

  const startLocal = `${visit.scheduled_date}T${time}:00`;
  const endLocal = `${visit.scheduled_date}T${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}:00`;

  try {
    const description = [
      `Service: ${visit.service_name}`,
      `Customer: ${visit.customer_name}`,
      visit.assigned_tech ? `Tech: ${visit.assigned_tech}` : null,
      `Address: ${visit.address}`,
      `\nManaged by PestDesk`,
    ].filter(Boolean).join("\n");

    const res = await calendar.events.insert({
      calendarId: "primary",
      requestBody: {
        summary: `${visit.service_name} — ${visit.customer_name}`,
        description,
        start: { dateTime: startLocal, timeZone: tz },
        end: { dateTime: endLocal, timeZone: tz },
        location: visit.address,
      },
    });

    const eventId = res.data.id ?? null;
    if (eventId) {
      await supabase
        .from("service_visits")
        .update({ calendar_event_id: eventId })
        .eq("id", visit.id);
    }
    return eventId;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Keeping a visit's event in step with the visit
// ---------------------------------------------------------------------------

// The company's calendar, or null when none is connected. Throws when the
// saved token can no longer be refreshed.
async function companyCalendar(
  companyId: string
): Promise<{ calendar: calendar_v3.Calendar; tz: string } | null> {
  const supabase = createServiceClient();
  const { data: company, error } = await supabase
    .from("companies")
    .select("google_calendar_token, timezone")
    .eq("id", companyId)
    .single();
  if (error) throw error;
  if (!company?.google_calendar_token) return null;

  const { calendar, tokenRefreshed, newToken } = await getCalendarClient(
    company.google_calendar_token as CalendarToken
  );
  if (tokenRefreshed && newToken) {
    const { error: saveError } = await supabase
      .from("companies")
      .update({ google_calendar_token: newToken })
      .eq("id", companyId);
    if (saveError) console.error("[calendar] Saving the refreshed token failed:", saveError);
  }

  return { calendar, tz: (company.timezone as string) ?? "America/Los_Angeles" };
}

// "2:00 PM" or "14:00" as minutes after midnight; null for anything else.
function clockToMinutes(text: string): number | null {
  const match = text.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3]?.toUpperCase();
  if (period === "PM" && hour < 12) hour += 12;
  if (period === "AM" && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

// Local start and end for a visit's event. A slot is "2:00 PM - 4:00 PM", a
// single time, or free text; without a readable start the event sits at 8 AM,
// and without a readable end it lasts an hour.
export function visitEventTimes(
  date: string,
  slot: string | null
): { start: string; end: string } {
  const [startText, endText] = (slot ?? "").split(" - ");
  const start = clockToMinutes(startText ?? "") ?? 8 * 60;
  const parsedEnd = clockToMinutes(endText ?? "");
  // The event stays on the visit's date.
  const end = Math.min(parsedEnd !== null && parsedEnd > start ? parsedEnd : start + 60, 23 * 60 + 59);
  const stamp = (minutes: number) =>
    `${date}T${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00`;
  return { start: stamp(start), end: stamp(end) };
}

// Move a visit's event to the visit's new date and time. Throws when Google
// refuses; does nothing when the company has no calendar connected.
export async function moveVisitCalendarEvent(
  companyId: string,
  eventId: string,
  visit: { scheduled_date: string; scheduled_time_slot: string | null }
): Promise<void> {
  const connected = await companyCalendar(companyId);
  if (!connected) return;

  const { start, end } = visitEventTimes(visit.scheduled_date, visit.scheduled_time_slot);
  await connected.calendar.events.patch({
    calendarId: "primary",
    eventId,
    requestBody: {
      start: { dateTime: start, timeZone: connected.tz },
      end: { dateTime: end, timeZone: connected.tz },
    },
  });
}

// Delete a cancelled visit's event. An event that is already gone counts as
// deleted. Throws on any other failure; does nothing when the company has no
// calendar connected.
export async function deleteVisitCalendarEvent(companyId: string, eventId: string): Promise<void> {
  const connected = await companyCalendar(companyId);
  if (!connected) return;

  try {
    await connected.calendar.events.delete({ calendarId: "primary", eventId });
  } catch (err) {
    const status = (err as { response?: { status?: number } }).response?.status;
    if (status === 404 || status === 410) return;
    throw err;
  }
}
