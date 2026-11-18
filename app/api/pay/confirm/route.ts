import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { retrievePaymentIntent } from "@/lib/stripe-connect";
import { rateLimitAsync, getIp } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  try {
    const ip = getIp(request);
    const { limited } = await rateLimitAsync("pay-confirm", ip, 10, 60_000);
    if (limited) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const { paymentToken } = await request.json();
    if (!paymentToken) {
      return NextResponse.json(
        { error: "Missing payment token" },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    const { data: invoice } = await supabase
      .from("invoices")
      .select(
        "id, stripe_payment_intent_id, status, companies!inner(stripe_connect_account_id)"
      )
      .eq("payment_token", paymentToken)
      .single();

    if (!invoice || !invoice.stripe_payment_intent_id) {
      return NextResponse.json(
        { error: "Invoice not found" },
        { status: 404 }
      );
    }

    if (invoice.status === "paid") {
      return NextResponse.json({ status: "already_paid" });
    }

    const connectedAccountId = (invoice.companies as any)
      ?.stripe_connect_account_id;

    const pi = await retrievePaymentIntent(
      invoice.stripe_payment_intent_id,
      connectedAccountId
    );

    if (pi.status === "succeeded") {
      const { error: saveError } = await supabase
        .from("invoices")
        .update({
          status: "paid",
          amount_paid: (pi.amount ?? 0) / 100,
          paid_at: new Date().toISOString(),
        })
        .eq("id", invoice.id);
      // The customer has paid, so they are still told so; the invoice needs
      // marking as paid by hand.
      if (saveError) {
        console.error("[pay-confirm] Payment succeeded but the invoice was not marked paid:", {
          invoice_id: invoice.id,
          payment_intent_id: pi.id,
          error: saveError,
        });
      }

      return NextResponse.json({ status: "paid" });
    }

    return NextResponse.json({ status: pi.status });
  } catch {
    return NextResponse.json(
      { error: "Internal error" },
      { status: 500 }
    );
  }
}
