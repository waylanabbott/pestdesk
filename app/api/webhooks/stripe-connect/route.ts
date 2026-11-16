import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createServiceClient } from "@/lib/supabase/server";
import { sendPaymentReceipt } from "@/lib/resend";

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
      const { error } = await supabase
        .from("companies")
        .update({
          stripe_connect_charges_enabled: account.charges_enabled ?? false,
          stripe_connect_payouts_enabled: account.payouts_enabled ?? false,
        })
        .eq("stripe_connect_account_id", connectedAccountId);

      // A 500 makes Stripe deliver the event again.
      if (error) {
        console.error("[stripe-connect-webhook] Account status update failed:", error);
        return NextResponse.json({ error: "Could not save account status" }, { status: 500 });
      }
      break;
    }

    case "payment_intent.succeeded": {
      const pi = event.data.object as Stripe.PaymentIntent;
      const invoiceId = pi.metadata?.invoice_id;
      if (invoiceId) {
        const now = new Date().toISOString();
        const amount = (pi.amount ?? 0) / 100;

        const { error: saveError } = await supabase
          .from("invoices")
          .update({
            status: "paid",
            amount_paid: amount,
            payment_method: "card",
            paid_at: now,
            stripe_payment_intent_id: pi.id,
            receipt_sent_at: now,
            updated_at: now,
          })
          .eq("id", invoiceId);

        // The customer has paid. Skip the receipt and return a 500 so Stripe
        // delivers the event again.
        if (saveError) {
          console.error("[stripe-connect-webhook] Payment received but invoice update failed:", {
            invoice_id: invoiceId,
            payment_intent_id: pi.id,
            error: saveError,
          });
          return NextResponse.json(
            { error: "Could not mark invoice paid", payment_intent_id: pi.id },
            { status: 500 }
          );
        }

        // Send receipt email
        const { data: invoice } = await supabase
          .from("invoices")
          .select("invoice_number, customer:customers(first_name, last_name, email, portal_token), company:companies(name, phone)")
          .eq("id", invoiceId)
          .single();

        if (invoice) {
          const cust = Array.isArray(invoice.customer) ? invoice.customer[0] : invoice.customer;
          const co = Array.isArray(invoice.company) ? invoice.company[0] : invoice.company;

          if (cust?.email) {
            const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://pestdesk.vercel.app";
            const portalUrl = cust.portal_token ? `${appUrl}/portal/${cust.portal_token}` : null;

            sendPaymentReceipt(
              { name: `${cust.first_name} ${cust.last_name}`, email: cust.email },
              { invoice_number: invoice.invoice_number, amount, payment_method: "card", paid_at: now },
              { name: co?.name || "Your pest control company", phone: co?.phone || null },
              portalUrl
            ).catch((err) => console.error("[webhook] Receipt email failed:", err));
          }
        }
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
