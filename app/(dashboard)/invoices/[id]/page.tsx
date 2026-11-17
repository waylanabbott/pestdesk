import { notFound } from "next/navigation";
import { getCompanyForDashboard } from "@/lib/admin";
import { InvoiceDetailClient } from "@/components/invoices/invoice-detail-client";
import { dayKey } from "@/lib/lead-metrics";
import { displayInvoiceStatus } from "@/lib/invoice-status";

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, company } = await getCompanyForDashboard();

  const { data: invoice } = await supabase
    .from("invoices")
    .select("*, customer:customers(first_name, last_name, email, phone, address_line1, address_city, address_state, address_zip, stripe_customer_id, card_on_file)")
    .eq("id", id)
    .single();

  if (!invoice || invoice.company_id !== company.id) {
    notFound();
  }

  const { data: lineItems } = await supabase
    .from("invoice_line_items")
    .select("*")
    .eq("invoice_id", id)
    .order("created_at");

  return (
    <InvoiceDetailClient
      invoice={{
        ...invoice,
        status: displayInvoiceStatus(invoice, dayKey(new Date(), company.timezone)),
      }}
      lineItems={lineItems ?? []}
      stripeEnabled={!!company.stripe_connect_account_id}
      companyName={company.name}
      companyPhone={company.phone ?? null}
    />
  );
}
