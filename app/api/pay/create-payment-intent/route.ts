import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { createPaymentIntent } from "@/lib/stripe-connect";
import { rateLimitAsync, getIp } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  try {
    const ip = getIp(request);
    const { limited } = await rateLimitAsync("pay", ip, 5, 60_000);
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
        "id, invoice_number, total, amount_paid, status, stripe_payment_intent_id, companies!inner(stripe_connect_account_id)"
      )
      .eq("payment_token", paymentToken)
      .single();

    if (!invoice) {
      return NextResponse.json(
        { error: "Invoice not found" },
        { status: 404 }
      );
    }

    const connectedAccountId = (invoice.companies as any)
      ?.stripe_connect_account_id;
    if (!connectedAccountId) {
      return NextResponse.json(
        { error: "Payments not enabled for this company" },
        { status: 400 }
      );
    }

    if (invoice.status === "paid") {
      return NextResponse.json(
        { error: "Invoice already paid" },
        { status: 400 }
      );
    }

    const amountDue = invoice.total - (invoice.amount_paid ?? 0);
    if (amountDue <= 0) {
      return NextResponse.json(
        { error: "Nothing owed" },
        { status: 400 }
      );
    }

    const pi = await createPaymentIntent(amountDue, connectedAccountId, {
      invoice_id: invoice.id,
      invoice_number: invoice.invoice_number,
      payment_token: paymentToken,
    });

    const { error: saveError } = await supabase
      .from("invoices")
      .update({ stripe_payment_intent_id: pi.id })
      .eq("id", invoice.id);
    // A payment that is not tied to the invoice could never be confirmed, so
    // the customer is not given the chance to make it.
    if (saveError) {
      console.error("[pay] Payment intent could not be saved on the invoice:", {
        invoice_id: invoice.id,
        payment_intent_id: pi.id,
        error: saveError,
      });
      return NextResponse.json(
        { error: "Payment could not be started. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      clientSecret: pi.client_secret,
    });
  } catch {
    return NextResponse.json(
      { error: "Internal error" },
      { status: 500 }
    );
  }
}
