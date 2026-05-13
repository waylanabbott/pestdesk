export interface Chemical {
  name: string;
  active_ingredient: string;
  epa_number: string;
}

export const COMMON_CHEMICALS: Chemical[] = [
  { name: "Demand CS", active_ingredient: "Lambda-cyhalothrin 9.7%", epa_number: "100-1066" },
  { name: "Suspend Polyzone", active_ingredient: "Deltamethrin 4.75%", epa_number: "432-1514" },
  { name: "Temprid FX", active_ingredient: "Imidacloprid 21% / Beta-cyfluthrin 10.5%", epa_number: "432-1544" },
  { name: "Termidor SC", active_ingredient: "Fipronil 9.1%", epa_number: "7969-210" },
  { name: "Phantom", active_ingredient: "Chlorfenapyr 21.45%", epa_number: "241-392" },
  { name: "Alpine WSG", active_ingredient: "Dinotefuran 40%", epa_number: "499-561" },
  { name: "Advion Cockroach Gel", active_ingredient: "Indoxacarb 0.6%", epa_number: "100-1484" },
  { name: "Vendetta Plus", active_ingredient: "Abamectin 0.05%", epa_number: "1021-2593" },
  { name: "Talstar P", active_ingredient: "Bifenthrin 7.9%", epa_number: "279-3206" },
  { name: "Cy-Kick CS", active_ingredient: "Cyfluthrin 6%", epa_number: "499-304" },
  { name: "Transport Mikron", active_ingredient: "Acetamiprid 22.73% / Bifenthrin 27.27%", epa_number: "279-9558" },
  { name: "Arilon", active_ingredient: "Indoxacarb 20%", epa_number: "100-1498" },
  { name: "Gentrol IGR", active_ingredient: "Hydroprene 9%", epa_number: "2724-469" },
  { name: "Tekko Pro", active_ingredient: "Pyriproxyfen 1.3% / Novaluron 1.3%", epa_number: "1021-2639" },
  { name: "D-Fense Dust", active_ingredient: "Deltamethrin 0.05%", epa_number: "432-772" },
  { name: "CimeXa Dust", active_ingredient: "Silica gel 92.1%", epa_number: "73079-12" },
  { name: "Zenprox EC", active_ingredient: "Etofenprox 20%", epa_number: "2724-791" },
  { name: "CrossFire Bed Bug", active_ingredient: "Metofluthrin 0.1% / Clothianidin 4%", epa_number: "1021-2564" },
];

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
  status: "new" | "qualified" | "quoted" | "booked" | "handed_off" | "lost" | "tracking" | "unqualified" | "sales_call";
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
