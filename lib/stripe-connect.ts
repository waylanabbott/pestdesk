import Stripe from "stripe";

let _stripe: Stripe | null = null;
function getConnectStripe(): Stripe {
  const key = process.env.STRIPE_CONNECT_SECRET_KEY;
  if (!key) throw new Error("STRIPE_CONNECT_SECRET_KEY is not configured");
  if (!_stripe) {
    _stripe = new Stripe(key, { apiVersion: "2026-04-22.dahlia" });
  }
  return _stripe;
}

export function isConnectConfigured(): boolean {
  return !!process.env.STRIPE_CONNECT_SECRET_KEY;
}

export async function createSetupIntent(stripeCustomerId: string) {
  const stripe = getConnectStripe();
  return stripe.setupIntents.create({
    customer: stripeCustomerId,
    payment_method_types: ["card"],
  });
}

export async function ensureStripeCustomer(params: {
  email?: string;
  name: string;
  phone?: string;
}) {
  const stripe = getConnectStripe();
  const customer = await stripe.customers.create({
    email: params.email || undefined,
    name: params.name,
    phone: params.phone || undefined,
  });
  return customer;
}

export async function chargeCustomer(
  stripeCustomerId: string,
  amount: number,
  description: string
) {
  const stripe = getConnectStripe();
  const paymentMethods = await stripe.paymentMethods.list({
    customer: stripeCustomerId,
    type: "card",
  });

  if (!paymentMethods.data.length) {
    throw new Error("No payment method on file");
  }

  return stripe.paymentIntents.create({
    amount: Math.round(amount * 100),
    currency: "usd",
    customer: stripeCustomerId,
    payment_method: paymentMethods.data[0].id,
    off_session: true,
    confirm: true,
    description,
  });
}

export async function getPaymentHistory(stripeCustomerId: string) {
  const stripe = getConnectStripe();
  const charges = await stripe.paymentIntents.list({
    customer: stripeCustomerId,
    limit: 50,
  });
  return charges.data;
}
