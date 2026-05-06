import { google, calendar_v3 } from "googleapis";
import { createServiceClient } from "./supabase/server";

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
    state: companyId,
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
    .select("google_calendar_token")
    .eq("id", companyId)
    .single();

  if (error || !company?.google_calendar_token) {
    return [];
  }

  const token = company.google_calendar_token as CalendarToken;

  let client: CalendarClientResult;
  try {
    client = await getCalendarClient(token);
  } catch {
    // Token is invalid or revoked — notify company and return empty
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

  // Business hours: 8am–6pm in the date's local context (treat as UTC for simplicity)
  const dayStart = new Date(`${date}T08:00:00`);
  const dayEnd = new Date(`${date}T18:00:00`);

  let events: calendar_v3.Schema$Event[] = [];
  try {
    const res = await calendar.events.list({
      calendarId: "primary",
      timeMin: dayStart.toISOString(),
      timeMax: dayEnd.toISOString(),
      singleEvents: true,
      orderBy: "startTime",
    });
    events = res.data.items ?? [];
  } catch {
    return [];
  }

  // Build list of busy intervals
  const busy: { start: number; end: number }[] = events
    .filter((e) => e.start?.dateTime && e.end?.dateTime)
    .map((e) => ({
      start: new Date(e.start!.dateTime!).getTime(),
      end: new Date(e.end!.dateTime!).getTime(),
    }));

  // Generate 1-hour slots from 8am to 6pm, excluding overlapping ones
  const slots: { start: string; end: string }[] = [];
  const slotDuration = 60 * 60 * 1000; // 1 hour in ms

  for (
    let t = dayStart.getTime();
    t + slotDuration <= dayEnd.getTime();
    t += slotDuration
  ) {
    const slotStart = t;
    const slotEnd = t + slotDuration;

    const overlaps = busy.some(
      (b) => b.start < slotEnd && b.end > slotStart
    );

    if (!overlaps) {
      slots.push({
        start: new Date(slotStart).toISOString(),
        end: new Date(slotEnd).toISOString(),
      });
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
    address: string;
    service: string;
  }
): Promise<string | null> {
  const supabase = createServiceClient();

  const { data: company, error } = await supabase
    .from("companies")
    .select("google_calendar_token, name")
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

    const res = await calendar.events.insert({
      calendarId: "primary",
      requestBody: {
        summary: `${leadDetails.service} — ${leadDetails.name}`,
        description,
        start: { dateTime: slot.start },
        end: { dateTime: slot.end },
        location: leadDetails.address,
      },
    });

    return res.data.id ?? null;
  } catch {
    return null;
  }
}
