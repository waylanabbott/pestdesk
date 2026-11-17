import { createServiceClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { PortalClient } from "./portal-client";
import { dayKey } from "@/lib/lead-metrics";
import { displayInvoiceStatus } from "@/lib/invoice-status";

export default async function PortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = createServiceClient();

  const { data: customer } = await supabase
    .from("customers")
    .select(
      `id, first_name, last_name, email, phone,
       address_line1, address_city, address_state, address_zip,
       stripe_customer_id, card_brand, card_last4, card_exp_month, card_exp_year,
       card_on_file, portal_token,
       companies!inner(id, name, phone, timezone, stripe_connect_account_id, stripe_connect_charges_enabled)`
    )
    .eq("portal_token", token)
    .single();

  if (!customer) notFound();

  const company = customer.companies as any;

  const { data: invoices } = await supabase
    .from("invoices")
    .select("id, invoice_number, status, total, amount_paid, due_date, created_at, paid_at, payment_token")
    .eq("customer_id", customer.id)
    .order("created_at", { ascending: false })
    .limit(50);

  const today = dayKey(new Date(), company.timezone);

  const totalOwed = (invoices ?? [])
    .filter((inv) => inv.status !== "paid" && inv.status !== "void")
    .reduce((sum, inv) => sum + (inv.total - (inv.amount_paid ?? 0)), 0);

  return (
    <div className="min-h-screen bg-muted/40">
      <div className="mx-auto max-w-2xl px-4 py-8">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-primary/10">
            <span className="text-lg font-bold text-primary">
              {company.name.charAt(0).toUpperCase()}
            </span>
          </div>
          <h1 className="text-lg font-semibold text-foreground">{company.name}</h1>
          {company.phone && (
            <p className="text-sm text-muted-foreground">{company.phone}</p>
          )}
        </div>

        <PortalClient
          token={token}
          customer={{
            id: customer.id,
            name: `${customer.first_name} ${customer.last_name}`,
            email: customer.email,
            cardOnFile: customer.card_on_file ?? false,
            cardBrand: customer.card_brand,
            cardLast4: customer.card_last4,
            cardExpMonth: customer.card_exp_month,
            cardExpYear: customer.card_exp_year,
          }}
          invoices={(invoices ?? []).map((inv) => ({
            id: inv.id,
            invoiceNumber: inv.invoice_number,
            status: displayInvoiceStatus(inv, today),
            total: inv.total,
            amountPaid: inv.amount_paid ?? 0,
            dueDate: inv.due_date,
            createdAt: inv.created_at,
            paidAt: inv.paid_at,
            paymentToken: inv.payment_token,
          }))}
          totalOwed={totalOwed}
          companyName={company.name}
          connectedAccountId={company.stripe_connect_account_id}
          stripeEnabled={!!company.stripe_connect_account_id && company.stripe_connect_charges_enabled}
        />

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Powered by PestDesk
        </p>
      </div>
    </div>
  );
}
