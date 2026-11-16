import { NextRequest, NextResponse } from "next/server";
import { constructWebhookEvent, PLANS, type PlanKey } from "@/lib/stripe";
import { createServiceClient } from "@/lib/supabase/server";
import type Stripe from "stripe";

function resolvePlanFromSubscription(subscription: Stripe.Subscription): PlanKey | null {
  const metaPlan = subscription.metadata?.plan as PlanKey | undefined;
  if (metaPlan && metaPlan in PLANS) return metaPlan;

  const priceId = subscription.items?.data?.[0]?.price?.id;
  if (priceId) {
    for (const [key, config] of Object.entries(PLANS)) {
      if (config.priceId && config.priceId === priceId) return key as PlanKey;
    }
  }
  return null;
}

// A 500 makes Stripe deliver the event again.
function saveFailed(eventType: string, error: unknown) {
  console.error(`[stripe-webhook] ${eventType}: company update failed:`, error);
  return NextResponse.json({ error: "Could not save subscription change" }, { status: 500 });
}

export async function POST(request: NextRequest) {
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }

  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = constructWebhookEvent(body, signature);
  } catch (err) {
    console.error("[stripe-webhook] Signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const supabase = createServiceClient();

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const companyId = session.metadata?.company_id;
      const plan = session.metadata?.plan;
      const customerId = session.customer as string;
      const subscriptionId = session.subscription as string;

      if (companyId) {
        const { error } = await supabase
          .from("companies")
          .update({
            stripe_customer_id: customerId,
            stripe_subscription_id: subscriptionId,
            plan: plan || "starter",
          })
          .eq("id", companyId);
        if (error) return saveFailed(event.type, error);
      }
      break;
    }

    case "invoice.paid": {
      const invoice = event.data.object as Stripe.Invoice;
      const subscriptionId = (invoice as unknown as { subscription: string }).subscription;
      if (subscriptionId) {
        const { error } = await supabase
          .from("companies")
          .update({ stripe_subscription_id: subscriptionId })
          .eq("stripe_customer_id", invoice.customer as string);
        if (error) return saveFailed(event.type, error);
      }
      break;
    }

    case "customer.subscription.updated": {
      const subscription = event.data.object as Stripe.Subscription;
      const companyId = subscription.metadata?.company_id;
      const plan = resolvePlanFromSubscription(subscription);

      if (companyId) {
        const update: Record<string, unknown> = {
          stripe_subscription_id: subscription.id,
        };
        if (plan) update.plan = plan;
        if (subscription.status === "past_due") update.payment_failed = true;
        if (subscription.status === "active") update.payment_failed = false;

        const { error } = await supabase.from("companies").update(update).eq("id", companyId);
        if (error) return saveFailed(event.type, error);
      }
      break;
    }

    case "customer.subscription.deleted": {
      const subscription = event.data.object as Stripe.Subscription;
      const customerId = subscription.customer as string;

      const { error } = await supabase
        .from("companies")
        .update({
          stripe_subscription_id: null,
          plan: null,
        })
        .eq("stripe_customer_id", customerId);
      if (error) return saveFailed(event.type, error);
      break;
    }

    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      console.warn(
        `[stripe-webhook] Payment failed for customer ${invoice.customer}`
      );
      const { error } = await supabase
        .from("companies")
        .update({ payment_failed: true })
        .eq("stripe_customer_id", invoice.customer as string);
      if (error) return saveFailed(event.type, error);
      break;
    }

    default:
      break;
  }

  return NextResponse.json({ received: true });
}
