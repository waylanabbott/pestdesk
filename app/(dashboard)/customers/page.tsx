import { getCompanyForDashboard } from "@/lib/admin";
import { CustomerListClient } from "@/components/customers/customer-list-client";
import { dayKey } from "@/lib/lead-metrics";
import { OPEN_INVOICE_STATUSES, isInvoiceOverdue } from "@/lib/invoice-status";

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const { supabase, company } = await getCompanyForDashboard();
  const params = await searchParams;

  const [{ data: customers }, { data: openInvoices }] = await Promise.all([
    supabase
      .from("customers")
      .select(
        `*, service_plans(id, interval, next_service_date, status, service:services(name))`
      )
      .eq("company_id", company.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("invoices")
      .select("customer_id, status, due_date, total, amount_paid")
      .eq("company_id", company.id)
      .in("status", OPEN_INVOICE_STATUSES),
  ]);
  const today = dayKey(new Date(), company.timezone);
  const overdueInvoices = (openInvoices ?? []).filter((inv) => isInvoiceOverdue(inv, today));

  const pastDueIds = new Set<string>();
  for (const inv of overdueInvoices) {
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
