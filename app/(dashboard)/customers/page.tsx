import { getCompanyForDashboard } from "@/lib/admin";
import { CustomerListClient } from "@/components/customers/customer-list-client";

export default async function CustomersPage() {
  const { supabase, company } = await getCompanyForDashboard();

  const { data: customers } = await supabase
    .from("customers")
    .select(
      `*, service_plans(id, interval, next_service_date, status, service:services(name))`
    )
    .eq("company_id", company.id)
    .order("created_at", { ascending: false });

  return (
    <CustomerListClient customers={customers ?? []} companyId={company.id} />
  );
}
