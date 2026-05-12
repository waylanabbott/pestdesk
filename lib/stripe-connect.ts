import Stripe from "stripe";

const PLATFORM_FEE_PERCENT = 0.029; // 2.9% platform fee

let _stripe: Stripe | null = null;
function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not configured");
  if (!_stripe) {
    _stripe = new Stripe(key, { apiVersion: "2026-04-22.dahlia" });
  }
  return _stripe;
}

// ---------------------------------------------------------------------------
// Express account onboarding
// ---------------------------------------------------------------------------

export async function createExpressAccount(params: {
  email: string;
  businessName: string;
  country?: string;
}): Promise<string> {
  const stripe = getStripe();
  const account = await stripe.accounts.create({
    type: "express",
    country: params.country ?? "US",
    email: params.email,
    business_profile: { name: params.businessName },
    capabilities: {
      card_payments: { requested: true },
      transfers: { requested: true },
    },
  });
  return account.id;
}

export async function createAccountLink(
  accountId: string,
  refreshUrl: string,
  returnUrl: string
): Promise<string> {
  const stripe = getStripe();
  const link = await stripe.accountLinks.create({
    account: accountId,
    refresh_url: refreshUrl,
    return_url: returnUrl,
    type: "account_onboarding",
  });
  return link.url;
}

export async function createLoginLink(accountId: string): Promise<string> {
  const stripe = getStripe();
  const link = await stripe.accounts.createLoginLink(accountId);
  return link.url;
}

export async function getAccountStatus(accountId: string): Promise<{
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
}> {
  const stripe = getStripe();
  const account = await stripe.accounts.retrieve(accountId);
  return {
    chargesEnabled: account.charges_enabled ?? false,
    payoutsEnabled: account.payouts_enabled ?? false,
    detailsSubmitted: account.details_submitted ?? false,
  };
}

// ---------------------------------------------------------------------------
// Customer management (on connected account)
// ---------------------------------------------------------------------------

export async function ensureStripeCustomer(
  params: { email?: string; name: string; phone?: string },
  connectedAccountId: string
) {
  const stripe = getStripe();
  return stripe.customers.create(
    {
      email: params.email || undefined,
      name: params.name,
      phone: params.phone || undefined,
    },
    { stripeAccount: connectedAccountId }
  );
}

// ---------------------------------------------------------------------------
// Payment methods (on connected account)
// ---------------------------------------------------------------------------

export async function createSetupIntent(
  stripeCustomerId: string,
  connectedAccountId: string
) {
  const stripe = getStripe();
  return stripe.setupIntents.create(
    { customer: stripeCustomerId, payment_method_types: ["card"] },
    { stripeAccount: connectedAccountId }
  );
}

// ---------------------------------------------------------------------------
// Charging (on connected account)
// ---------------------------------------------------------------------------

export async function chargeCustomer(
  stripeCustomerId: string,
  amount: number,
  description: string,
  connectedAccountId: string
) {
  const stripe = getStripe();
  const paymentMethods = await stripe.paymentMethods.list(
    { customer: stripeCustomerId, type: "card" },
    { stripeAccount: connectedAccountId }
  );

  if (!paymentMethods.data.length) {
    throw new Error("No payment method on file");
  }

  const amountCents = Math.round(amount * 100);
  return stripe.paymentIntents.create(
    {
      amount: amountCents,
      currency: "usd",
      customer: stripeCustomerId,
      payment_method: paymentMethods.data[0].id,
      off_session: true,
      confirm: true,
      description,
      application_fee_amount: Math.round(amountCents * PLATFORM_FEE_PERCENT),
    },
    { stripeAccount: connectedAccountId }
  );
}

export async function getPaymentHistory(
  stripeCustomerId: string,
  connectedAccountId: string
) {
  const stripe = getStripe();
  const charges = await stripe.paymentIntents.list(
    { customer: stripeCustomerId, limit: 50 },
    { stripeAccount: connectedAccountId }
  );
  return charges.data;
}

// ---------------------------------------------------------------------------
// Invoicing (on connected account)
// ---------------------------------------------------------------------------

export async function createStripeInvoice(
  params: {
    stripeCustomerId: string;
    lineItems: { description: string; amount: number; quantity?: number }[];
    dueDate?: Date;
    memo?: string;
  },
  connectedAccountId: string
) {
  const stripe = getStripe();

  const invoice = await stripe.invoices.create(
    {
      customer: params.stripeCustomerId,
      collection_method: "send_invoice",
      due_date: params.dueDate
        ? Math.floor(params.dueDate.getTime() / 1000)
        : Math.floor(Date.now() / 1000) + 30 * 86400,
      description: params.memo || undefined,
    },
    { stripeAccount: connectedAccountId }
  );

  for (const item of params.lineItems) {
    await stripe.invoiceItems.create(
      {
        customer: params.stripeCustomerId,
        invoice: invoice.id,
        description: item.description,
        amount: Math.round(item.amount * 100 * (item.quantity ?? 1)),
        currency: "usd",
      },
      { stripeAccount: connectedAccountId }
    );
  }

  return invoice;
}

export async function sendStripeInvoice(
  stripeInvoiceId: string,
  connectedAccountId: string
) {
  const stripe = getStripe();
  return stripe.invoices.sendInvoice(stripeInvoiceId, undefined, {
    stripeAccount: connectedAccountId,
  });
}

export async function finalizeStripeInvoice(
  stripeInvoiceId: string,
  connectedAccountId: string
) {
  const stripe = getStripe();
  return stripe.invoices.finalizeInvoice(stripeInvoiceId, undefined, {
    stripeAccount: connectedAccountId,
  });
}

export async function voidStripeInvoice(
  stripeInvoiceId: string,
  connectedAccountId: string
) {
  const stripe = getStripe();
  return stripe.invoices.voidInvoice(stripeInvoiceId, undefined, {
    stripeAccount: connectedAccountId,
  });
}

export async function chargeInvoiceNow(
  stripeCustomerId: string,
  stripeInvoiceId: string,
  connectedAccountId: string
) {
  const stripe = getStripe();

  const invoice = await stripe.invoices.retrieve(stripeInvoiceId, undefined, {
    stripeAccount: connectedAccountId,
  });
  if (invoice.status === "draft") {
    await stripe.invoices.finalizeInvoice(stripeInvoiceId, undefined, {
      stripeAccount: connectedAccountId,
    });
  }

  const paymentMethods = await stripe.paymentMethods.list(
    { customer: stripeCustomerId, type: "card" },
    { stripeAccount: connectedAccountId }
  );

  if (!paymentMethods.data.length) {
    throw new Error("No payment method on file");
  }

  return stripe.invoices.pay(
    stripeInvoiceId,
    { payment_method: paymentMethods.data[0].id },
    { stripeAccount: connectedAccountId }
  );
}

// ---------------------------------------------------------------------------
// Payment intents for public "Pay Now" page
// ---------------------------------------------------------------------------

export async function createPaymentIntent(
  amount: number,
  connectedAccountId: string,
  metadata?: Record<string, string>
) {
  const stripe = getStripe();
  const amountCents = Math.round(amount * 100);
  return stripe.paymentIntents.create(
    {
      amount: amountCents,
      currency: "usd",
      automatic_payment_methods: { enabled: true },
      application_fee_amount: Math.round(amountCents * PLATFORM_FEE_PERCENT),
      metadata,
    },
    { stripeAccount: connectedAccountId }
  );
}

export async function retrievePaymentIntent(
  paymentIntentId: string,
  connectedAccountId: string
) {
  const stripe = getStripe();
  return stripe.paymentIntents.retrieve(paymentIntentId, undefined, {
    stripeAccount: connectedAccountId,
  });
}
