// PestRoutes integration scaffold
// The PestRoutes API is not publicly documented. This module provides the
// interface that the rest of the app expects. Implement when API access is granted.

interface PestRoutesConfig {
  apiKey: string;
  subdomain: string;
}

interface PestRoutesSlot {
  start: string;
  end: string;
  technicianId?: string;
  technicianName?: string;
}

interface PestRoutesCustomer {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  address: string;
}

interface PestRoutesAppointment {
  id: string;
  customerId: string;
  scheduledAt: string;
  duration: number;
  type: string;
  notes?: string;
}

function getBaseUrl(subdomain: string): string {
  return `https://${subdomain}.pestroutes.com/api/v2`;
}

export async function testConnection(
  config: PestRoutesConfig
): Promise<boolean> {
  // TODO: Call PestRoutes API health/auth endpoint to verify credentials
  // Expected: GET {baseUrl}/auth/test with API key header
  // Return true if 200, false otherwise
  const _baseUrl = getBaseUrl(config.subdomain);
  console.warn(
    "[pestroutes] testConnection not implemented — API docs required"
  );
  return false;
}

export async function getAvailableSlots(
  config: PestRoutesConfig,
  date: string
): Promise<PestRoutesSlot[]> {
  // TODO: Fetch available scheduling slots from PestRoutes
  // Expected endpoint: GET {baseUrl}/scheduling/slots?date={date}
  // Parse response into PestRoutesSlot[]
  // Handle pagination if needed
  const _baseUrl = getBaseUrl(config.subdomain);
  console.warn(
    "[pestroutes] getAvailableSlots not implemented — API docs required"
  );
  return [];
}

export async function createCustomer(
  config: PestRoutesConfig,
  details: {
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
    address: string;
  }
): Promise<PestRoutesCustomer | null> {
  // TODO: Create customer in PestRoutes CRM
  // Expected: POST {baseUrl}/customers with JSON body
  // Return created customer object with PestRoutes ID
  const _baseUrl = getBaseUrl(config.subdomain);
  console.warn(
    "[pestroutes] createCustomer not implemented — API docs required"
  );
  return null;
}

export async function createAppointment(
  config: PestRoutesConfig,
  details: {
    customerId: string;
    slotStart: string;
    duration: number;
    serviceType: string;
    notes?: string;
    address: string;
  }
): Promise<PestRoutesAppointment | null> {
  // TODO: Create appointment in PestRoutes scheduler
  // Expected: POST {baseUrl}/appointments with JSON body
  // Return created appointment with PestRoutes ID
  const _baseUrl = getBaseUrl(config.subdomain);
  console.warn(
    "[pestroutes] createAppointment not implemented — API docs required"
  );
  return null;
}

export async function cancelAppointment(
  config: PestRoutesConfig,
  appointmentId: string
): Promise<boolean> {
  // TODO: Cancel appointment in PestRoutes
  // Expected: DELETE or PATCH {baseUrl}/appointments/{id}
  const _baseUrl = getBaseUrl(config.subdomain);
  console.warn(
    "[pestroutes] cancelAppointment not implemented — API docs required"
  );
  return false;
}
