import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { chargeCustomer, chargeInvoiceNow } from "@/lib/stripe-connect";
import { sendPaymentReceipt } from "@/lib/resend";

async function getCompanyId(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase.from("companies").select("id").eq("user_id", userId).single();
  return data?.id ?? null;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const companyId = await getCompanyId(supabase, user.id);

    const svc = createServiceClient();

    const { data: invoice } = await svc
      .from("invoices")
      .select("*, customer:customers(first_name, last_name, email, stripe_customer_id, card_on_file)")
      .eq("id", id)
      .single();

    if (!invoice || !companyId || invoice.company_id !== companyId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (invoice.status === "paid" || invoice.status === "void") {
      return NextResponse.json({ error: "Invoice already " + invoice.status }, { status: 400 });
    }

    const { data: company } = await svc
      .from("companies")
      .select("stripe_connect_account_id")
      .eq("id", companyId)
      .single();

    const connectedAccountId = company?.stripe_connect_account_id;
    if (!connectedAccountId) {
      return NextResponse.json({ error: "Connect Stripe in Settings to charge cards" }, { status: 400 });
    }

    const customer = Array.isArray(invoice.customer) ? invoice.customer[0] : invoice.customer;
    if (!customer?.stripe_customer_id) {
      return NextResponse.json({ error: "Customer has no Stripe account" }, { status: 400 });
    }

    if (!customer.card_on_file) {
      return NextResponse.json({ error: "No card on file" }, { status: 400 });
    }

    const now = new Date().toISOString();
    let paymentIntentId: string | null = null;

    try {
      if (invoice.stripe_invoice_id) {
        const result = await chargeInvoiceNow(
          customer.stripe_customer_id,
          invoice.stripe_invoice_id,
          connectedAccountId
        );
        const pi = (result as unknown as Record<string, unknown>).payment_intent;
        paymentIntentId = typeof pi === "string"
          ? pi
          : (pi as { id?: string } | null)?.id ?? null;
      } else {
        const result = await chargeCustomer(
          customer.stripe_customer_id,
          invoice.total,
          `Invoice ${invoice.invoice_number}`,
          connectedAccountId
        );
        paymentIntentId = result.id;
      }

      await svc
        .from("invoices")
        .update({
          status: "paid",
          amount_paid: invoice.total,
          payment_method: "card",
          paid_at: now,
          stripe_payment_intent_id: paymentIntentId,
          updated_at: now,
        })
        .eq("id", id);

      // Send receipt
      if (customer.email) {
        const { data: co } = await svc.from("companies").select("name, phone").eq("id", companyId).single();
        sendPaymentReceipt(
          { name: `${customer.first_name} ${customer.last_name}`, email: customer.email },
          { invoice_number: invoice.invoice_number, amount: invoice.total, payment_method: "card", paid_at: now },
          { name: co?.name || "Your pest control company", phone: co?.phone || null }
        ).catch((err) => console.error("[invoice-charge] Receipt failed:", err));
      }

      return NextResponse.json({ charged: true, payment_intent_id: paymentIntentId });
    } catch (err) {
      console.error("[invoice-charge] Payment failed:", err);
      return NextResponse.json(
        { error: "Payment failed" },
        { status: 402 }
      );
    }
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
