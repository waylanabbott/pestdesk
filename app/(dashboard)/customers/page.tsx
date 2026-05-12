import { getCompanyForDashboard } from "@/lib/admin";
import { CustomerListClient } from "@/components/customers/customer-list-client";

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const { supabase, company } = await getCompanyForDashboard();
  const params = await searchParams;

  const [{ data: customers }, { data: overdueInvoices }] = await Promise.all([
    supabase
      .from("customers")
      .select(
        `*, service_plans(id, interval, next_service_date, status, service:services(name))`
      )
      .eq("company_id", company.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("invoices")
      .select("customer_id, total, amount_paid")
      .eq("company_id", company.id)
      .eq("status", "overdue"),
  ]);

  const pastDueIds = new Set<string>();
  for (const inv of overdueInvoices ?? []) {
    if ((inv.total ?? 0) - (inv.amount_paid ?? 0) > 0) {
      pastDueIds.add(inv.customer_id);
    }
  }

  return (
    <CustomerListClient
      customers={customers ?? []}
      companyId={company.id}
      pastDueCustomerIds={[...pastDueIds]}
      initialFilter={params.filter}
    />
  );
}
