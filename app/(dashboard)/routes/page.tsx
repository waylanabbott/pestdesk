import { getCompanyForDashboard } from "@/lib/admin";
import { RoutesClient } from "@/components/routes/routes-client";

export default async function RoutesPage() {
  const { supabase, company } = await getCompanyForDashboard();

  const { data: routes } = await supabase
    .from("routes")
    .select("*")
    .eq("company_id", company.id)
    .order("route_date", { ascending: false });

  const { data: customers } = await supabase
    .from("customers")
    .select(
      "id, first_name, last_name, address_line1, address_city, address_state, address_zip, lat, lng"
    )
    .eq("company_id", company.id)
    .eq("status", "active")
    .order("last_name");

  const { data: visits } = await supabase
    .from("service_visits")
    .select("id, customer_id, scheduled_date, service:services(name)")
    .eq("company_id", company.id)
    .eq("status", "scheduled")
    .order("scheduled_date");

  return (
    <RoutesClient
      routes={routes ?? []}
      customers={customers ?? []}
      visits={visits ?? []}
      companyId={company.id}
    />
  );
}
