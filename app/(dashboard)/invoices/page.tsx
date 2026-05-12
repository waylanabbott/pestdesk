import { getCompanyForDashboard } from "@/lib/admin";
import { InvoiceListClient } from "@/components/invoices/invoice-list-client";
import { BillingPageClient } from "@/components/invoices/billing-page-client";

export default async function InvoicesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const { supabase, company } = await getCompanyForDashboard();

  // Mark overdue invoices
  const today = new Date().toISOString().split("T")[0];
  await supabase
    .from("invoices")
    .update({ status: "overdue", updated_at: new Date().toISOString() })
    .eq("company_id", company.id)
    .eq("status", "sent")
    .lt("due_date", today);

  const { data: invoices } = await supabase
    .from("invoices")
    .select("*, customer:customers(first_name, last_name, email, phone)")
    .eq("company_id", company.id)
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <BillingPageClient initialTab={tab ?? "invoices"}>
      <InvoiceListClient invoices={invoices ?? []} />
    </BillingPageClient>
  );
}
