import { getCompanyForDashboard } from "@/lib/admin";
import { InvoiceListClient } from "@/components/invoices/invoice-list-client";
import { BillingPageClient } from "@/components/invoices/billing-page-client";
import { dayKey } from "@/lib/lead-metrics";
import { displayInvoiceStatus } from "@/lib/invoice-status";

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const { supabase, company } = await getCompanyForDashboard();

  const { data: invoices } = await supabase
    .from("invoices")
    .select("*, customer:customers(first_name, last_name, email, phone)")
    .eq("company_id", company.id)
    .order("created_at", { ascending: false })
    .limit(200);

  const today = dayKey(new Date(), company.timezone);

  return (
    <BillingPageClient initialTab={tab ?? "invoices"}>
      <InvoiceListClient
        invoices={(invoices ?? []).map((inv) => ({ ...inv, status: displayInvoiceStatus(inv, today) }))}
      />
    </BillingPageClient>
  );
}
