import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { requireVerifiedEmail } from "@/lib/email-verification";
import { getImpersonatedCompanyId, isAdminUser } from "@/lib/admin";
import { chargeCustomer, chargeInvoiceNow } from "@/lib/stripe-connect";
import { sendPaymentReceipt } from "@/lib/resend";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const unverified = await requireVerifiedEmail(auth.companyId);
    if (unverified) return unverified;

    // Block admin impersonation for payment operations
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user && isAdminUser(user) && await getImpersonatedCompanyId()) {
      return NextResponse.json({ error: "Payment operations are not available during admin impersonation" }, { status: 403 });
    }

    const svc = createServiceClient();

    const { data: invoice } = await svc
      .from("invoices")
      .select("*, customer:customers(first_name, last_name, email, stripe_customer_id, card_on_file)")
      .eq("id", id)
      .single();

    if (!invoice || invoice.company_id !== auth.companyId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (invoice.status === "paid" || invoice.status === "void") {
      return NextResponse.json({ error: "Invoice already " + invoice.status }, { status: 400 });
    }

    const { data: company } = await svc
      .from("companies")
      .select("stripe_connect_account_id")
      .eq("id", auth.companyId)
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

      const { error: saveError } = await svc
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

      // The card has been charged at this point. Report the payment id so it
      // can be reconciled by hand, and skip the receipt.
      if (saveError) {
        console.error("[invoice-charge] Card charged but invoice update failed:", {
          invoice_id: id,
          payment_intent_id: paymentIntentId,
          error: saveError,
        });
        return NextResponse.json(
          {
            error: "Card was charged but the invoice could not be updated",
            charged: true,
            payment_intent_id: paymentIntentId,
          },
          { status: 500 }
        );
      }

      // Send receipt
      if (customer.email) {
        const { data: co } = await svc.from("companies").select("name, phone").eq("id", auth.companyId).single();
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
