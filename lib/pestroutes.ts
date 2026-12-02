import { createServiceClient } from "./supabase/server";
import { decryptString } from "./crypto";

// FieldRoutes (formerly PestRoutes) REST API client.
// All endpoints use POST with form-encoded auth params.
// Pattern: /entity/search (returns IDs, or IDs+data with includeData=1)
//          /entity/get (accepts array of IDs, returns max 1000 records)

interface FieldRoutesConfig {
  subdomain: string;
  authenticationKey: string;
  authenticationToken: string;
}

// ---------------------------------------------------------------------------
// Response types from FieldRoutes API
// ---------------------------------------------------------------------------

interface FRCustomer {
  customerID: number;
  fname: string;
  lname: string;
  companyName?: string;
  phone1?: string;
  phone2?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  lat?: number;
  lng?: number;
  status?: number; // 0=active, -1=frozen, -2=cancelled
  source?: string;
  dateAdded?: string;
  dateUpdated?: string;
  billingFName?: string;
  billingLName?: string;
  billingPhone?: string;
  billingEmail?: string;
  billingAddress?: string;
  billingCity?: string;
  billingState?: string;
  billingZip?: string;
}

interface FRSubscription {
  subscriptionID: number;
  customerID: number;
  officeID?: number;
  serviceID?: number;
  serviceDescription?: string;
  frequency?: number; // days between services
  recurringCharge?: number;
  initialCharge?: number;
  contractValue?: number;
  nextServiceDate?: string;
  lastServiceDate?: string;
  agreementDate?: string;
  renewalDate?: string;
  expirationDate?: string;
  active?: number; // 1=active, 0=inactive
  status?: number; // -1=cancelled, -2=frozen
  dateAdded?: string;
  dateUpdated?: string;
  preferredTech?: number;
  regionID?: number;
}

interface FRAppointment {
  appointmentID: number;
  customerID: number;
  subscriptionID?: number;
  routeID?: number;
  date?: string;
  start?: string;
  end?: string;
  duration?: number;
  type?: number;
  status?: number; // 0=pending, 1=completed, 2=no-show, -1=cancelled, -2=rescheduled
  statusText?: string;
  notes?: string;
  officeNotes?: string;
  timeIn?: string;
  timeOut?: string;
  dateCompleted?: string;
  servicedBy?: number;
  completedBy?: number;
  dateAdded?: string;
  dateUpdated?: string;
  ticketID?: number;
  amountCollected?: number;
}

interface FRTicket {
  ticketID: number;
  customerID: number;
  subscriptionID?: number;
  appointmentID?: number;
  serviceID?: number;
  date?: string;
  invoiceDate?: string;
  dateDue?: string;
  total?: number;
  subTotal?: number;
  taxAmount?: number;
  balance?: number;
  active?: number;
  dateAdded?: string;
  dateUpdated?: string;
}

interface FRServiceType {
  typeID: number;
  description?: string;
  defaultDuration?: number;
  category?: string;
  dateUpdated?: string;
}

interface FRChemical {
  chemicalID: number;
  name?: string;
  activeIngredient?: string;
  epaNumber?: string;
  category?: string;
  unit?: string;
  dateUpdated?: string;
}

// ---------------------------------------------------------------------------
// Core API helpers
// ---------------------------------------------------------------------------

// A subdomain like "evil.com/x?" would send the request, with the API key, to
// another host, so only a plain DNS label is accepted.
export function isValidFieldRoutesSubdomain(subdomain: string): boolean {
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(subdomain);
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
): Promise<{ success: boolean; data: Record<string, unknown>; error?: string }> {
  if (!isValidFieldRoutesSubdomain(config.subdomain)) {
    return { success: false, data: {}, error: "Invalid FieldRoutes subdomain" };
  }

  const body = authParams(config);
  for (const [k, v] of Object.entries(params)) {
    body.set(k, v);
  }

  const res = await fetch(`${baseUrl(config.subdomain)}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(30000),
  });

  if (!res.ok) {
    return { success: false, data: {}, error: `HTTP ${res.status}` };
  }

  const json = await res.json();

  if (json.success === false || json.error) {
    return {
      success: false,
      data: {},
      error: json.error || json.message || "Unknown error",
    };
  }

  return { success: true, data: json };
}

// Search with includeData=1 returns IDs + first 1000 records.
// If >1000, fetch the overflow IDs via /get in batches.
async function searchAll<T>(
  config: FieldRoutesConfig,
  entity: string,
  searchParams: Record<string, string> = {}
): Promise<T[]> {
  const pluralKey = `${entity}s`;
  const idKey = `${entity}IDs`;
  const overflowKey = `${entity}IDsNoDataExported`;

  const result = await apiCall(config, `/${entity}/search`, {
    ...searchParams,
    includeData: "1",
  });

  if (!result.success) return [];

  const records = (result.data[pluralKey] as T[]) ?? [];
  const overflowIds = (result.data[overflowKey] as number[]) ?? [];

  if (overflowIds.length === 0) return records;

  // Fetch overflow in batches of 1000
  for (let i = 0; i < overflowIds.length; i += 1000) {
    const batch = overflowIds.slice(i, i + 1000);
    const body = authParams(config);
    batch.forEach((id) => body.append(`${idKey}[]`, String(id)));

    const batchRes = await fetch(
      `${baseUrl(config.subdomain)}/${entity}/get`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        signal: AbortSignal.timeout(30000),
      }
    );

    if (batchRes.ok) {
      const batchJson = await batchRes.json();
      const batchRecords = (batchJson[pluralKey] as T[]) ?? [];
      records.push(...batchRecords);
    }
  }

  return records;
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
    authenticationKey: decryptString(data.pestroutes_api_key),
    authenticationToken: decryptString(data.pestroutes_api_token),
  };
}

// ---------------------------------------------------------------------------
// Connection test
// ---------------------------------------------------------------------------

export async function testConnection(
  config: FieldRoutesConfig
): Promise<{ connected: boolean; officeName?: string; error?: string }> {
  const result = await apiCall(config, "/office/search", { includeData: "1" });

  if (!result.success) {
    return { connected: false, error: result.error };
  }

  const offices = (result.data.offices as Array<{ officeName: string }>) ?? [];
  return {
    connected: true,
    officeName: offices[0]?.officeName,
  };
}

// ---------------------------------------------------------------------------
// Fetch all entities for import
// ---------------------------------------------------------------------------

export async function fetchCustomers(
  config: FieldRoutesConfig
): Promise<FRCustomer[]> {
  return searchAll<FRCustomer>(config, "customer");
}

export async function fetchSubscriptions(
  config: FieldRoutesConfig
): Promise<FRSubscription[]> {
  return searchAll<FRSubscription>(config, "subscription");
}

export async function fetchAppointments(
  config: FieldRoutesConfig,
  dateStart?: string
): Promise<FRAppointment[]> {
  const params: Record<string, string> = {};
  if (dateStart) params.dateStart = dateStart;
  return searchAll<FRAppointment>(config, "appointment", params);
}

export async function fetchTickets(
  config: FieldRoutesConfig
): Promise<FRTicket[]> {
  return searchAll<FRTicket>(config, "ticket");
}

export async function fetchServiceTypes(
  config: FieldRoutesConfig
): Promise<FRServiceType[]> {
  return searchAll<FRServiceType>(config, "serviceType");
}

export async function fetchChemicals(
  config: FieldRoutesConfig
): Promise<FRChemical[]> {
  return searchAll<FRChemical>(config, "chemical");
}

// ---------------------------------------------------------------------------
// Full import: FieldRoutes → PestDesk
// ---------------------------------------------------------------------------

export interface ImportResult {
  customers: { imported: number; skipped: number };
  servicePlans: { imported: number; skipped: number };
  visits: { imported: number; skipped: number };
  invoices: { imported: number; skipped: number };
  error?: string;
}

function mapFRStatus(frStatus?: number): "active" | "inactive" | "cancelled" {
  if (frStatus === -2) return "cancelled";
  if (frStatus === -1 || frStatus === 0) return "inactive";
  return "active";
}

function mapFRCustomerStatus(
  frStatus?: number
): "active" | "inactive" | "cancelled" {
  if (frStatus === -2) return "cancelled";
  if (frStatus === -1) return "inactive";
  return "active";
}

function mapFRFrequencyToInterval(
  days?: number
): "monthly" | "bi_monthly" | "quarterly" | "semi_annual" | "annual" {
  if (!days || days <= 35) return "monthly";
  if (days <= 70) return "bi_monthly";
  if (days <= 100) return "quarterly";
  if (days <= 200) return "semi_annual";
  return "annual";
}

function mapFRAppointmentStatus(
  frStatus?: number
): "scheduled" | "completed" | "cancelled" | "no_show" {
  switch (frStatus) {
    case 1:
      return "completed";
    case 2:
      return "no_show";
    case -1:
    case -2:
      return "cancelled";
    default:
      return "scheduled";
  }
}

function mapFRInvoiceStatus(
  ticket: FRTicket
): "draft" | "sent" | "paid" | "overdue" | "void" {
  if (!ticket.active || ticket.active === 0) return "void";
  const balance = ticket.balance ?? 0;
  if (balance <= 0) return "paid";
  if (ticket.dateDue) {
    const due = new Date(ticket.dateDue);
    if (due < new Date()) return "overdue";
  }
  return "sent";
}

export async function importFromFieldRoutes(
  companyId: string,
  options: {
    customers?: boolean;
    servicePlans?: boolean;
    visits?: boolean;
    invoices?: boolean;
  } = { customers: true, servicePlans: true, visits: true, invoices: true }
): Promise<ImportResult> {
  const config = await getConfig(companyId);
  if (!config) {
    return {
      customers: { imported: 0, skipped: 0 },
      servicePlans: { imported: 0, skipped: 0 },
      visits: { imported: 0, skipped: 0 },
      invoices: { imported: 0, skipped: 0 },
      error: "FieldRoutes not connected",
    };
  }

  const supabase = createServiceClient();
  const result: ImportResult = {
    customers: { imported: 0, skipped: 0 },
    servicePlans: { imported: 0, skipped: 0 },
    visits: { imported: 0, skipped: 0 },
    invoices: { imported: 0, skipped: 0 },
  };

  // Maps: FieldRoutes ID → PestDesk UUID (for linking records)
  const customerMap = new Map<number, string>();
  const planMap = new Map<number, string>();

  // ------ Customers ------
  if (options.customers !== false) {
    const frCustomers = await fetchCustomers(config);

    // Load existing FR IDs to skip
    const { data: existing } = await supabase
      .from("customers")
      .select("id, fieldroutes_customer_id")
      .eq("company_id", companyId)
      .not("fieldroutes_customer_id", "is", null);

    const existingMap = new Map<number, string>();
    (existing ?? []).forEach((c) => {
      if (c.fieldroutes_customer_id) {
        existingMap.set(c.fieldroutes_customer_id, c.id);
      }
    });

    for (const fr of frCustomers) {
      if (existingMap.has(fr.customerID)) {
        customerMap.set(fr.customerID, existingMap.get(fr.customerID)!);
        result.customers.skipped++;
        continue;
      }

      const { data: inserted, error } = await supabase
        .from("customers")
        .insert({
          company_id: companyId,
          first_name: fr.fname || "",
          last_name: fr.lname || "",
          email: fr.email || null,
          phone: fr.phone1 || null,
          address_line1: fr.address || null,
          address_city: fr.city || null,
          address_state: fr.state || null,
          address_zip: fr.zip || null,
          lat: fr.lat || null,
          lng: fr.lng || null,
          source: "import",
          status: mapFRCustomerStatus(fr.status),
          fieldroutes_customer_id: fr.customerID,
        })
        .select("id")
        .single();

      if (inserted && !error) {
        customerMap.set(fr.customerID, inserted.id);
        result.customers.imported++;
      }
    }
  } else {
    // Still load the map for linking
    const { data: existing } = await supabase
      .from("customers")
      .select("id, fieldroutes_customer_id")
      .eq("company_id", companyId)
      .not("fieldroutes_customer_id", "is", null);

    (existing ?? []).forEach((c) => {
      if (c.fieldroutes_customer_id) {
        customerMap.set(c.fieldroutes_customer_id, c.id);
      }
    });
  }

  // ------ Service Plans (from FR Subscriptions) ------
  if (options.servicePlans !== false) {
    const frSubscriptions = await fetchSubscriptions(config);

    // We need a service to link plans to. Find or create a generic one.
    let { data: genericService } = await supabase
      .from("services")
      .select("id")
      .eq("company_id", companyId)
      .eq("name", "General Pest Control")
      .single();

    if (!genericService) {
      const { data: created } = await supabase
        .from("services")
        .insert({
          company_id: companyId,
          name: "General Pest Control",
          base_price: 0,
          is_recurring: true,
        })
        .select("id")
        .single();
      genericService = created;
    }

    // Also try to map FR service types to PestDesk services
    const frServiceTypes = await fetchServiceTypes(config);
    const serviceTypeMap = new Map<number, string>();

    for (const st of frServiceTypes) {
      const name = st.description || `Service Type ${st.typeID}`;
      let { data: svc } = await supabase
        .from("services")
        .select("id")
        .eq("company_id", companyId)
        .eq("name", name)
        .single();

      if (!svc) {
        const { data: created } = await supabase
          .from("services")
          .insert({
            company_id: companyId,
            name,
            base_price: 0,
            duration_minutes: st.defaultDuration || 60,
            is_recurring: true,
          })
          .select("id")
          .single();
        svc = created;
      }

      if (svc) serviceTypeMap.set(st.typeID, svc.id);
    }

    // Load existing to skip
    const { data: existingPlans } = await supabase
      .from("service_plans")
      .select("id, fieldroutes_subscription_id")
      .eq("company_id", companyId)
      .not("fieldroutes_subscription_id", "is", null);

    const existingPlanMap = new Map<number, string>();
    (existingPlans ?? []).forEach((p) => {
      if (p.fieldroutes_subscription_id) {
        existingPlanMap.set(p.fieldroutes_subscription_id, p.id);
      }
    });

    for (const fr of frSubscriptions) {
      if (existingPlanMap.has(fr.subscriptionID)) {
        planMap.set(
          fr.subscriptionID,
          existingPlanMap.get(fr.subscriptionID)!
        );
        result.servicePlans.skipped++;
        continue;
      }

      const customerId = customerMap.get(fr.customerID);
      if (!customerId) {
        result.servicePlans.skipped++;
        continue;
      }

      const serviceId =
        (fr.serviceID ? serviceTypeMap.get(fr.serviceID) : null) ??
        genericService?.id;

      if (!serviceId) {
        result.servicePlans.skipped++;
        continue;
      }

      let planStatus: "active" | "paused" | "cancelled" = "active";
      if (fr.status === -1 || fr.active === 0) planStatus = "cancelled";
      else if (fr.status === -2) planStatus = "paused";

      const { data: inserted, error } = await supabase
        .from("service_plans")
        .insert({
          company_id: companyId,
          customer_id: customerId,
          service_id: serviceId,
          interval: mapFRFrequencyToInterval(fr.frequency),
          price: fr.recurringCharge ?? 0,
          next_service_date: fr.nextServiceDate || null,
          last_service_date: fr.lastServiceDate || null,
          status: planStatus,
          fieldroutes_subscription_id: fr.subscriptionID,
        })
        .select("id")
        .single();

      if (inserted && !error) {
        planMap.set(fr.subscriptionID, inserted.id);
        result.servicePlans.imported++;
      }
    }
  } else {
    const { data: existing } = await supabase
      .from("service_plans")
      .select("id, fieldroutes_subscription_id")
      .eq("company_id", companyId)
      .not("fieldroutes_subscription_id", "is", null);

    (existing ?? []).forEach((p) => {
      if (p.fieldroutes_subscription_id) {
        planMap.set(p.fieldroutes_subscription_id, p.id);
      }
    });
  }

  // ------ Visits (from FR Appointments) ------
  if (options.visits !== false) {
    // Only import last 12 months to keep it manageable
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    const dateStart = oneYearAgo.toISOString().split("T")[0];

    const frAppointments = await fetchAppointments(config, dateStart);

    const { data: existingVisits } = await supabase
      .from("service_visits")
      .select("id, fieldroutes_appointment_id")
      .eq("company_id", companyId)
      .not("fieldroutes_appointment_id", "is", null);

    const existingVisitSet = new Set<number>();
    (existingVisits ?? []).forEach((v) => {
      if (v.fieldroutes_appointment_id)
        existingVisitSet.add(v.fieldroutes_appointment_id);
    });

    // Batch service_id lookup — use generic service as fallback
    const { data: genericSvc } = await supabase
      .from("services")
      .select("id")
      .eq("company_id", companyId)
      .limit(1)
      .single();

    for (const fr of frAppointments) {
      if (existingVisitSet.has(fr.appointmentID)) {
        result.visits.skipped++;
        continue;
      }

      const customerId = customerMap.get(fr.customerID);
      if (!customerId) {
        result.visits.skipped++;
        continue;
      }

      const planId = fr.subscriptionID
        ? planMap.get(fr.subscriptionID) ?? null
        : null;

      const visitStatus = mapFRAppointmentStatus(fr.status);

      const { error } = await supabase.from("service_visits").insert({
        company_id: companyId,
        customer_id: customerId,
        service_plan_id: planId,
        service_id: genericSvc?.id ?? null,
        scheduled_date: fr.date || null,
        status: visitStatus,
        completed_at: fr.dateCompleted || null,
        notes: fr.notes || null,
        tech_notes: fr.officeNotes || null,
        amount_charged: fr.amountCollected ?? null,
        fieldroutes_appointment_id: fr.appointmentID,
      });

      if (!error) {
        result.visits.imported++;
      }
    }
  }

  // ------ Invoices (from FR Tickets) ------
  if (options.invoices !== false) {
    const frTickets = await fetchTickets(config);

    const { data: existingInvoices } = await supabase
      .from("invoices")
      .select("id, fieldroutes_ticket_id")
      .eq("company_id", companyId)
      .not("fieldroutes_ticket_id", "is", null);

    const existingInvoiceSet = new Set<number>();
    (existingInvoices ?? []).forEach((inv) => {
      if (inv.fieldroutes_ticket_id)
        existingInvoiceSet.add(inv.fieldroutes_ticket_id);
    });

    // Get the latest invoice number to continue the sequence
    const { data: lastInvoice } = await supabase
      .from("invoices")
      .select("invoice_number")
      .eq("company_id", companyId)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    let nextNum =
      parseInt(lastInvoice?.invoice_number?.replace(/\D/g, "") || "0") + 1;

    for (const fr of frTickets) {
      if (existingInvoiceSet.has(fr.ticketID)) {
        result.invoices.skipped++;
        continue;
      }

      const customerId = customerMap.get(fr.customerID);
      if (!customerId) {
        result.invoices.skipped++;
        continue;
      }

      const total = fr.total ?? 0;
      const balance = fr.balance ?? 0;
      const amountPaid = total - balance;
      const status = mapFRInvoiceStatus(fr);

      const { error } = await supabase.from("invoices").insert({
        company_id: companyId,
        customer_id: customerId,
        invoice_number: `FR-${String(nextNum++).padStart(4, "0")}`,
        status,
        subtotal: fr.subTotal ?? total,
        tax_rate: 0,
        tax_amount: fr.taxAmount ?? 0,
        total,
        amount_paid: amountPaid > 0 ? amountPaid : 0,
        due_date: fr.dateDue || null,
        paid_at: status === "paid" ? fr.dateUpdated || new Date().toISOString() : null,
        fieldroutes_ticket_id: fr.ticketID,
      });

      if (!error) {
        result.invoices.imported++;
      }
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Lead sync: PestDesk lead → FieldRoutes customer + appointment (existing)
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
    .eq("company_id", companyId)
    .single();

  if (!lead) {
    return { success: false, error: "Lead not found" };
  }

  let customerId = lead.pestroutes_customer_id;

  if (!customerId && lead.homeowner_phone) {
    const result = await apiCall(config, "/customer/search", {
      phone1: lead.homeowner_phone,
      includeData: "1",
    });
    if (result.success) {
      const customers = (result.data.customers as FRCustomer[]) ?? [];
      if (customers.length > 0) {
        customerId = String(customers[0].customerID);
      }
    }
  }

  if (!customerId && lead.homeowner_name) {
    const [firstName, ...lastParts] = lead.homeowner_name.split(" ");
    const lastName = lastParts.join(" ") || firstName;

    const createResult = await apiCall(config, "/customer/create", {
      fname: firstName,
      lname: lastName,
      phone1: lead.homeowner_phone || "",
      email: lead.homeowner_email || "",
      address: lead.address || "",
      source: "PestDesk",
    });

    if (createResult.success) {
      customerId = String(
        (createResult.data as { customerID?: number }).customerID ?? ""
      );
    }
  }

  if (!customerId) {
    return { success: false, error: "Could not create FieldRoutes customer" };
  }

  await supabase
    .from("leads")
    .update({ pestroutes_customer_id: customerId })
    .eq("id", leadId)
    .eq("company_id", companyId);

  const appointment = lead.appointments?.[0];
  if (appointment && !appointment.pestroutes_appointment_id) {
    const apptResult = await apiCall(config, "/appointment/create", {
      customerID: customerId,
      date: appointment.scheduled_at?.split("T")[0] ?? "",
      start: appointment.scheduled_at ?? "",
      duration: String(appointment.duration_minutes || 60),
      type: "0",
      notes: `PestDesk lead #${leadId}. Pest: ${lead.pest_type || "General"}. ${lead.address || ""}`,
    });

    const frAppointmentId = apptResult.success
      ? String(
          (apptResult.data as { appointmentID?: number }).appointmentID ?? ""
        )
      : null;

    if (frAppointmentId) {
      await supabase
        .from("appointments")
        .update({ pestroutes_appointment_id: frAppointmentId })
        .eq("id", appointment.id);
    }

    return {
      success: true,
      customerId,
      appointmentId: frAppointmentId ?? undefined,
    };
  }

  return { success: true, customerId };
}
