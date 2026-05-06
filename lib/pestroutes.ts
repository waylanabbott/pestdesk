import { createServiceClient } from "./supabase/server";

// FieldRoutes (formerly PestRoutes) REST API client.
// All endpoints use POST with form-encoded auth params.

interface FieldRoutesConfig {
  subdomain: string;
  authenticationKey: string;
  authenticationToken: string;
}

interface FieldRoutesCustomer {
  customerID: string;
  fname: string;
  lname: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  zip: string;
}

interface FieldRoutesAppointment {
  appointmentID: string;
  customerID: string;
  date: string;
  start: string;
  end: string;
  duration: number;
  type: string;
  status: string;
  notes: string;
}

interface FieldRoutesServiceType {
  typeID: string;
  description: string;
  defaultDuration: number;
  defaultPrice: number;
}

function baseUrl(subdomain: string): string {
  return `https://${subdomain}.pestroutes.com/api`;
}

function authParams(config: FieldRoutesConfig): URLSearchParams {
  return new URLSearchParams({
    authenticationKey: config.authenticationKey,
    authenticationToken: config.authenticationToken,
  });
}

async function apiCall(
  config: FieldRoutesConfig,
  endpoint: string,
  params: Record<string, string> = {}
): Promise<{ success: boolean; data: unknown; error?: string }> {
  const body = authParams(config);
  for (const [k, v] of Object.entries(params)) {
    body.set(k, v);
  }

  const res = await fetch(`${baseUrl(config.subdomain)}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    return { success: false, data: null, error: `HTTP ${res.status}` };
  }

  const json = await res.json();

  if (json.success === false || json.error) {
    return { success: false, data: null, error: json.error || json.message || "Unknown error" };
  }

  return { success: true, data: json };
}

// ---------------------------------------------------------------------------
// Load config from company record
// ---------------------------------------------------------------------------

export async function getConfig(
  companyId: string
): Promise<FieldRoutesConfig | null> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("companies")
    .select("pestroutes_subdomain, pestroutes_api_key, pestroutes_api_token")
    .eq("id", companyId)
    .single();

  if (
    !data?.pestroutes_subdomain ||
    !data?.pestroutes_api_key ||
    !data?.pestroutes_api_token
  ) {
    return null;
  }

  return {
    subdomain: data.pestroutes_subdomain,
    authenticationKey: data.pestroutes_api_key,
    authenticationToken: data.pestroutes_api_token,
  };
}

// ---------------------------------------------------------------------------
// Connection test
// ---------------------------------------------------------------------------

export async function testConnection(
  config: FieldRoutesConfig
): Promise<{ connected: boolean; officeName?: string; error?: string }> {
  const result = await apiCall(config, "/office/search", { officeIDs: "0" });

  if (!result.success) {
    return { connected: false, error: result.error };
  }

  const offices = (result.data as { offices?: Array<{ officeName: string }> })
    ?.offices;
  return {
    connected: true,
    officeName: offices?.[0]?.officeName,
  };
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

export async function searchCustomer(
  config: FieldRoutesConfig,
  phone: string
): Promise<FieldRoutesCustomer | null> {
  const result = await apiCall(config, "/customer/search", {
    phone,
    includeData: "0",
  });

  if (!result.success) return null;

  const customers = (
    result.data as { customers?: FieldRoutesCustomer[] }
  )?.customers;
  return customers?.[0] ?? null;
}

export async function createCustomer(
  config: FieldRoutesConfig,
  details: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    address: string;
    city?: string;
    state?: string;
    zip?: string;
  }
): Promise<string | null> {
  const result = await apiCall(config, "/customer/create", {
    fname: details.firstName,
    lname: details.lastName,
    phone1: details.phone,
    email: details.email || "",
    address: details.address,
    city: details.city || "",
    state: details.state || "",
    zip: details.zip || "",
    source: "PestDesk",
  });

  if (!result.success) {
    console.error("[fieldroutes] createCustomer failed:", result.error);
    return null;
  }

  return (result.data as { customerID?: string })?.customerID ?? null;
}

export async function getCustomer(
  config: FieldRoutesConfig,
  customerId: string
): Promise<FieldRoutesCustomer | null> {
  const result = await apiCall(config, "/customer/search", {
    customerIDs: customerId,
    includeData: "0",
  });

  if (!result.success) return null;

  const customers = (
    result.data as { customers?: FieldRoutesCustomer[] }
  )?.customers;
  return customers?.[0] ?? null;
}

// ---------------------------------------------------------------------------
// Appointments
// ---------------------------------------------------------------------------

export async function searchAppointments(
  config: FieldRoutesConfig,
  params: {
    customerId?: string;
    dateStart?: string;
    dateEnd?: string;
    status?: string;
  }
): Promise<FieldRoutesAppointment[]> {
  const apiParams: Record<string, string> = {};
  if (params.customerId) apiParams.customerIDs = params.customerId;
  if (params.dateStart) apiParams.dateStart = params.dateStart;
  if (params.dateEnd) apiParams.dateEnd = params.dateEnd;
  if (params.status) apiParams.status = params.status;

  const result = await apiCall(config, "/appointment/search", apiParams);
  if (!result.success) return [];

  return (
    (result.data as { appointments?: FieldRoutesAppointment[] })
      ?.appointments ?? []
  );
}

export async function createAppointment(
  config: FieldRoutesConfig,
  details: {
    customerId: string;
    date: string;
    start: string;
    duration: number;
    serviceType: string;
    notes?: string;
  }
): Promise<string | null> {
  const result = await apiCall(config, "/appointment/create", {
    customerID: details.customerId,
    date: details.date,
    start: details.start,
    duration: String(details.duration),
    type: details.serviceType,
    notes: details.notes || "Booked via PestDesk",
  });

  if (!result.success) {
    console.error("[fieldroutes] createAppointment failed:", result.error);
    return null;
  }

  return (result.data as { appointmentID?: string })?.appointmentID ?? null;
}

export async function cancelAppointment(
  config: FieldRoutesConfig,
  appointmentId: string
): Promise<boolean> {
  const result = await apiCall(config, "/appointment/cancel", {
    appointmentID: appointmentId,
  });
  return result.success;
}

// ---------------------------------------------------------------------------
// Service types
// ---------------------------------------------------------------------------

export async function getServiceTypes(
  config: FieldRoutesConfig
): Promise<FieldRoutesServiceType[]> {
  const result = await apiCall(config, "/serviceType/search");
  if (!result.success) return [];

  return (
    (result.data as { serviceTypes?: FieldRoutesServiceType[] })
      ?.serviceTypes ?? []
  );
}

// ---------------------------------------------------------------------------
// Service history for a customer
// ---------------------------------------------------------------------------

export async function getServiceHistory(
  config: FieldRoutesConfig,
  customerId: string
): Promise<FieldRoutesAppointment[]> {
  return searchAppointments(config, {
    customerId,
    status: "Completed",
  });
}

// ---------------------------------------------------------------------------
// Lead sync: PestDesk lead → FieldRoutes customer + appointment
// ---------------------------------------------------------------------------

export async function syncLeadToFieldRoutes(
  companyId: string,
  leadId: string
): Promise<{
  success: boolean;
  customerId?: string;
  appointmentId?: string;
  error?: string;
}> {
  const config = await getConfig(companyId);
  if (!config) {
    return { success: false, error: "FieldRoutes not connected" };
  }

  const supabase = createServiceClient();

  const { data: lead } = await supabase
    .from("leads")
    .select("*, appointments(*)")
    .eq("id", leadId)
    .single();

  if (!lead) {
    return { success: false, error: "Lead not found" };
  }

  // Find or create customer
  let customerId = lead.pestroutes_customer_id;

  if (!customerId && lead.homeowner_phone) {
    const existing = await searchCustomer(config, lead.homeowner_phone);
    if (existing) {
      customerId = existing.customerID;
    }
  }

  if (!customerId && lead.homeowner_name) {
    const [firstName, ...lastParts] = lead.homeowner_name.split(" ");
    const lastName = lastParts.join(" ") || firstName;

    customerId = await createCustomer(config, {
      firstName,
      lastName,
      phone: lead.homeowner_phone || "",
      email: lead.homeowner_email || undefined,
      address: lead.address || "",
    });
  }

  if (!customerId) {
    return { success: false, error: "Could not create FieldRoutes customer" };
  }

  // Save customer ID back to lead
  await supabase
    .from("leads")
    .update({ pestroutes_customer_id: customerId })
    .eq("id", leadId);

  // Sync appointment if booked
  const appointment = lead.appointments?.[0];
  if (appointment && !appointment.pestroutes_appointment_id) {
    const frAppointmentId = await createAppointment(config, {
      customerId,
      date: appointment.scheduled_at?.split("T")[0],
      start: appointment.scheduled_at,
      duration: appointment.duration_minutes || 60,
      serviceType: "General Pest Control",
      notes: `PestDesk lead #${leadId}. Pest: ${lead.pest_type || "General"}. ${lead.address || ""}`,
    });

    if (frAppointmentId) {
      await supabase
        .from("appointments")
        .update({ pestroutes_appointment_id: frAppointmentId })
        .eq("id", appointment.id);
    }

    return { success: true, customerId, appointmentId: frAppointmentId ?? undefined };
  }

  return { success: true, customerId };
}
