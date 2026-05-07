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
  widget: {
    name: "PestDesk Widget",
    price: 14900, // $149/mo in cents
    priceId: process.env.STRIPE_WIDGET_PRICE_ID || "",
    features: [
      "AI chat widget for your website",
      "Lead intake & qualification",
      "Google Calendar integration",
      "Email notifications",
      "Analytics dashboard",
    ],
  },
  full_site: {
    name: "PestDesk Full Site",
    price: 29900, // $299/mo in cents
    priceId: process.env.STRIPE_FULL_SITE_PRICE_ID || "",
    features: [
      "Everything in Widget plan",
      "AI-powered full website",
      "Voice call handling",
      "SMS follow-up sequences",
      "PestRoutes integration",
      "Priority support",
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
