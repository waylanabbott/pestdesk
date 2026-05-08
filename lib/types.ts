export interface Company {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  phone: string | null;
  email: string;
  address: string | null;
  logo_url: string | null;
  plan: "widget" | "full_site";
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  onboarding_complete: boolean;
  google_calendar_token: GoogleCalendarToken | null;
  google_calendar_id: string | null;
  twilio_phone_number: string | null;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface GoogleCalendarToken {
  access_token: string;
  refresh_token: string;
  expiry_date: number;
}

export interface Service {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  base_price: number;
  price_modifier_json: Record<string, number> | null;
  duration_minutes: number;
  is_recurring: boolean;
  recurring_interval: string | null;
  active: boolean;
  service_category: "standard" | "specialty";
  recurring_price: number | null;
  created_at: string;
}

export interface Lead {
  id: string;
  company_id: string;
  channel: "chat" | "voice" | "sms";
  status: "new" | "qualified" | "quoted" | "booked" | "handed_off" | "lost" | "tracking" | "unqualified";
  homeowner_name: string | null;
  homeowner_phone: string | null;
  homeowner_email: string | null;
  address: string | null;
  pest_type: string | null;
  severity: "low" | "medium" | "high" | null;
  description: string | null;
  quoted_price: number | null;
  quoted_service_id: string | null;
  preferred_date: string | null;
  preferred_time_slot: string | null;
  booked_at: string | null;
  calendar_event_id: string | null;
  conversation_json: unknown;
  summary: string | null;
  handoff_mode: "auto" | "rep" | null;
  rep_notified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  lead_id: string;
  company_id: string;
  role: "user" | "assistant";
  content: string;
  channel: "chat" | "voice" | "sms";
  created_at: string;
}

export interface Appointment {
  id: string;
  lead_id: string;
  company_id: string;
  service_id: string | null;
  scheduled_at: string;
  duration_minutes: number;
  address: string;
  calendar_event_id: string | null;
  status: "scheduled" | "confirmed" | "completed" | "cancelled";
  is_recurring: boolean;
  recurring_interval: string | null;
  parent_appointment_id: string | null;
  auto_scheduled: boolean;
  sms_reminder_sent: boolean;
  sms_reminder_scheduled_at: string | null;
  created_at: string;
}
