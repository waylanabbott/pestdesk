import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createServiceClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!secret || !key) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const body = await request.text();
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const stripe = new Stripe(key, { apiVersion: "2026-04-22.dahlia" });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, signature, secret);
  } catch (err) {
    console.error("[stripe-connect-webhook] Signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const supabase = createServiceClient();
  const connectedAccountId = event.account;

  switch (event.type) {
    case "account.updated": {
      const account = event.data.object as Stripe.Account;
      await supabase
        .from("companies")
        .update({
          stripe_connect_charges_enabled: account.charges_enabled ?? false,
          stripe_connect_payouts_enabled: account.payouts_enabled ?? false,
        })
        .eq("stripe_connect_account_id", connectedAccountId);
      break;
    }

    case "payment_intent.succeeded": {
      const pi = event.data.object as Stripe.PaymentIntent;
      const invoiceId = pi.metadata?.invoice_id;
      if (invoiceId) {
        await supabase
          .from("invoices")
          .update({
            status: "paid",
            amount_paid: (pi.amount ?? 0) / 100,
            payment_method: "card",
            paid_at: new Date().toISOString(),
            stripe_payment_intent_id: pi.id,
            updated_at: new Date().toISOString(),
          })
          .eq("id", invoiceId);
      }
      break;
    }

    case "payment_intent.payment_failed": {
      const pi = event.data.object as Stripe.PaymentIntent;
      console.error(
        `[stripe-connect-webhook] Payment failed for ${pi.id} on account ${connectedAccountId}:`,
        pi.last_payment_error?.message
      );
      break;
    }
  }

  return NextResponse.json({ received: true });
}
