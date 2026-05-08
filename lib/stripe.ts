import Stripe from "stripe";

let _stripe: Stripe | null = null;
function getStripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }
  if (!_stripe) {
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: "2026-04-22.dahlia",
    });
  }
  return _stripe;
}

export { getStripe };

// ---------------------------------------------------------------------------
// Plans
// ---------------------------------------------------------------------------

export const PLANS = {
  starter: {
    name: "Starter",
    price: 9900, // $99/mo in cents
    priceId: process.env.STRIPE_STARTER_PRICE_ID || "",
    customerLimit: 200,
    aiConversations: 200,
    features: [
      "Up to 200 customers",
      "Invoicing & payments tracking",
      "Customer management (CRM)",
      "Scheduling & routes",
      "AI chat widget",
      "200 AI conversations/mo",
      "Analytics dashboard",
    ],
  },
  pro: {
    name: "Pro",
    price: 19900, // $199/mo in cents
    priceId: process.env.STRIPE_PRO_PRICE_ID || "",
    customerLimit: 1000,
    aiConversations: 1000,
    features: [
      "Up to 1,000 customers",
      "Everything in Starter",
      "AI voice agent",
      "SMS reminders",
      "1,000 AI conversations/mo",
      "Google Calendar sync",
      "Priority support",
    ],
  },
  business: {
    name: "Business",
    price: 34900, // $349/mo in cents
    priceId: process.env.STRIPE_BUSINESS_PRICE_ID || "",
    customerLimit: -1, // unlimited
    aiConversations: -1, // unlimited
    features: [
      "Unlimited customers",
      "Everything in Pro",
      "Unlimited AI conversations",
      "Online payments (Stripe Connect)",
      "Batch invoicing",
      "Dedicated support",
    ],
  },
} as const;

export type PlanKey = keyof typeof PLANS;

// ---------------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------------

export async function createCheckoutSession(params: {
  companyId: string;
  companyEmail: string;
  plan: PlanKey;
  successUrl: string;
  cancelUrl: string;
  customerId?: string;
}): Promise<string | null> {
  const stripe = getStripe();
  const planConfig = PLANS[params.plan];

  if (!planConfig.priceId) {
    console.error(`[stripe] No price ID configured for plan: ${params.plan}`);
    return null;
  }

  const sessionParams: Stripe.Checkout.SessionCreateParams = {
    mode: "subscription",
    line_items: [{ price: planConfig.priceId, quantity: 1 }],
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    subscription_data: {
      trial_period_days: 14,
      metadata: { company_id: params.companyId, plan: params.plan },
    },
    metadata: { company_id: params.companyId, plan: params.plan },
  };

  if (params.customerId) {
    sessionParams.customer = params.customerId;
  } else {
    sessionParams.customer_email = params.companyEmail;
  }

  const session = await stripe.checkout.sessions.create(sessionParams);
  return session.url;
}

// ---------------------------------------------------------------------------
// Customer portal
// ---------------------------------------------------------------------------

export async function createPortalSession(
  customerId: string,
  returnUrl: string
): Promise<string | null> {
  const stripe = getStripe();

  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl,
  });

  return session.url;
}

// ---------------------------------------------------------------------------
// Webhook verification
// ---------------------------------------------------------------------------

export function constructWebhookEvent(
  body: string,
  signature: string
): Stripe.Event {
  const stripe = getStripe();
  return stripe.webhooks.constructEvent(
    body,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET!
  );
}
