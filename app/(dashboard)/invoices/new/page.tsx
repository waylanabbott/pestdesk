import { getCompanyForDashboard } from "@/lib/admin";
import { NewInvoiceForm } from "@/components/invoices/new-invoice-form";

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ customer_id?: string }>;
}) {
  const { supabase, company } = await getCompanyForDashboard();
  const params = await searchParams;

  const { data: customers } = await supabase
    .from("customers")
    .select(
      "id, first_name, last_name, email, phone, address_line1, address_city, address_state, address_zip"
    )
    .eq("company_id", company.id)
    .eq("status", "active")
    .order("first_name");

  const { data: services } = await supabase
    .from("services")
    .select("id, name, base_price, chemicals_json")
    .eq("company_id", company.id)
    .order("name");

  const { data: plans } = await supabase
    .from("service_plans")
    .select("id, customer_id, service_id, price, interval, services(name)")
    .eq("company_id", company.id)
    .eq("status", "active");

  const plansByCustomer = new Map<
    string,
    {
      id: string;
      service_id: string;
      price: number;
      interval: string;
      service_name: string;
    }[]
  >();
  for (const p of plans ?? []) {
    const svcName = Array.isArray(p.services)
      ? p.services[0]?.name
      : (p.services as { name: string } | null)?.name;
    const entry = {
      id: p.id,
      service_id: p.service_id,
      price: Number(p.price),
      interval: p.interval,
      service_name: svcName ?? "Service",
    };
    const existing = plansByCustomer.get(p.customer_id) ?? [];
    existing.push(entry);
    plansByCustomer.set(p.customer_id, existing);
  }

  const customersWithPlans = (customers ?? []).map((c) => ({
    ...c,
    plans: plansByCustomer.get(c.id) ?? [],
  }));

  const defaultTaxRate = Number(company.default_tax_rate) || 0;

  const companyState = parseStateFromAddress(company.address);

  return (
    <NewInvoiceForm
      customers={customersWithPlans}
      services={services ?? []}
      preselectedCustomerId={params.customer_id}
      defaultTaxRate={defaultTaxRate}
      companyState={companyState}
    />
  );
}

function parseStateFromAddress(address: string | null | undefined): string | null {
  if (!address) return null;
  const stateAbbrs = [
    "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN",
    "IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV",
    "NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN",
    "TX","UT","VT","VA","WA","WV","WI","WY",
  ];
  const words = address.replace(/[,]/g, " ").split(/\s+/);
  for (const w of words) {
    const upper = w.toUpperCase();
    if (stateAbbrs.includes(upper)) return upper;
  }
  const fullNames: Record<string, string> = {
    nevada: "NV", california: "CA", arizona: "AZ", texas: "TX",
    florida: "FL", utah: "UT", colorado: "CO", georgia: "GA",
  };
  const lower = address.toLowerCase();
  for (const [name, abbr] of Object.entries(fullNames)) {
    if (lower.includes(name)) return abbr;
  }
  return null;
}
