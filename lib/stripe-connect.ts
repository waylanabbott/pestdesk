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

export async function createStripeInvoice(params: {
  stripeCustomerId: string;
  lineItems: { description: string; amount: number; quantity?: number }[];
  dueDate?: Date;
  memo?: string;
}) {
  const stripe = getConnectStripe();

  const invoice = await stripe.invoices.create({
    customer: params.stripeCustomerId,
    collection_method: "send_invoice",
    due_date: params.dueDate
      ? Math.floor(params.dueDate.getTime() / 1000)
      : Math.floor(Date.now() / 1000) + 30 * 86400,
    description: params.memo || undefined,
  });

  for (const item of params.lineItems) {
    await stripe.invoiceItems.create({
      customer: params.stripeCustomerId,
      invoice: invoice.id,
      description: item.description,
      amount: Math.round(item.amount * 100 * (item.quantity ?? 1)),
      currency: "usd",
    });
  }

  return invoice;
}

export async function sendStripeInvoice(stripeInvoiceId: string) {
  const stripe = getConnectStripe();
  return stripe.invoices.sendInvoice(stripeInvoiceId);
}

export async function finalizeStripeInvoice(stripeInvoiceId: string) {
  const stripe = getConnectStripe();
  return stripe.invoices.finalizeInvoice(stripeInvoiceId);
}

export async function voidStripeInvoice(stripeInvoiceId: string) {
  const stripe = getConnectStripe();
  return stripe.invoices.voidInvoice(stripeInvoiceId);
}

export async function chargeInvoiceNow(stripeCustomerId: string, stripeInvoiceId: string) {
  const stripe = getConnectStripe();

  const invoice = await stripe.invoices.retrieve(stripeInvoiceId);
  if (invoice.status === "draft") {
    await stripe.invoices.finalizeInvoice(stripeInvoiceId);
  }

  const paymentMethods = await stripe.paymentMethods.list({
    customer: stripeCustomerId,
    type: "card",
  });

  if (!paymentMethods.data.length) {
    throw new Error("No payment method on file");
  }

  return stripe.invoices.pay(stripeInvoiceId, {
    payment_method: paymentMethods.data[0].id,
  });
}
