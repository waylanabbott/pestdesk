import type { SupabaseClient } from "@supabase/supabase-js";
import { dayKey } from "@/lib/lead-metrics";
import { OPEN_INVOICE_STATUSES } from "@/lib/invoice-status";

// The one definition of what "Charge all" charges. The AutoPay tab's numbers
// and the charge route both come from getAutopayDue, so the confirmation
// shows exactly what will be charged.
//
// An invoice is charged when all of these hold:
//   - it is sent and unpaid, and its due date is today or earlier in the
//     company's timezone (an invoice with no due date is never charged);
//   - its customer is active and has an active plan with auto_charge on;
//   - that customer has a card on file that has not expired.
// A customer who passes the first two but has no usable card is listed as
// "fix_payment" and is not charged.

export interface AutopayInvoice {
  id: string;
  invoice_number: string;
  due_date: string;
  total: number;
  balance: number;
}

export interface AutopayCustomer {
  id: string;
  first_name: string;
  last_name: string;
  stripe_customer_id: string | null;
  has_card: boolean;
  card_expired: boolean;
  card_last4: string | null;
  card_brand: string | null;
  card_exp_month: number | null;
  card_exp_year: number | null;
  // Total of the invoices below.
  balance: number;
  invoices: AutopayInvoice[];
  charge_status: "will_charge" | "fix_payment";
}

export interface AutopaySummary {
  willCharge: number;
  invoiceCount: number;
  totalReady: number;
  fixPayment: number;
  totalNeedsFix: number;
}

const toCents = (amount: number) => Math.round(amount * 100);

interface CardHolder {
  status: string;
  stripe_customer_id: string | null;
  card_on_file: boolean | null;
  card_exp_month: number | null;
  card_exp_year: number | null;
}

// Whether a customer has a card, and whether it has expired. `today` is a
// YYYY-MM-DD day in the company's timezone. A card with no expiry on record
// counts as not expired.
export function cardState(customer: CardHolder, today: string): { hasCard: boolean; cardExpired: boolean } {
  const [thisYear, thisMonth] = today.split("-").map(Number);
  return {
    hasCard: !!customer.card_on_file && !!customer.stripe_customer_id,
    cardExpired:
      !!customer.card_exp_year &&
      !!customer.card_exp_month &&
      (customer.card_exp_year < thisYear ||
        (customer.card_exp_year === thisYear && customer.card_exp_month < thisMonth)),
  };
}

// The customer half of the autopay rule, shared by Charge all and the
// recurring-invoices cron: an active customer with a card that has not
// expired. The caller checks that the plan itself has auto_charge on.
export function canAutoCharge(customer: CardHolder, today: string): boolean {
  const { hasCard, cardExpired } = cardState(customer, today);
  return customer.status === "active" && hasCard && !cardExpired;
}

// Throws when a query fails: a charge run must never go ahead on partial data.
export async function getAutopayDue(
  db: SupabaseClient,
  companyId: string
): Promise<{ customers: AutopayCustomer[]; summary: AutopaySummary }> {
  const { data: company, error: companyError } = await db
    .from("companies")
    .select("timezone")
    .eq("id", companyId)
    .single();
  if (companyError) throw companyError;
  const today = dayKey(new Date(), company.timezone);

  const { data: plans, error: plansError } = await db
    .from("service_plans")
    .select(
      "customer:customers!inner(id, first_name, last_name, status, stripe_customer_id, card_on_file, card_last4, card_brand, card_exp_month, card_exp_year)"
    )
    .eq("company_id", companyId)
    .eq("status", "active")
    .eq("auto_charge", true);
  if (plansError) throw plansError;

  const { data: invoices, error: invoicesError } = await db
    .from("invoices")
    .select("id, customer_id, invoice_number, total, amount_paid, due_date")
    .eq("company_id", companyId)
    .in("status", OPEN_INVOICE_STATUSES)
    .lte("due_date", today)
    .order("due_date");
  if (invoicesError) throw invoicesError;

  const dueByCustomer = new Map<string, AutopayInvoice[]>();
  for (const inv of invoices ?? []) {
    const balanceCents = toCents(inv.total) - toCents(inv.amount_paid ?? 0);
    if (balanceCents <= 0) continue;
    const list = dueByCustomer.get(inv.customer_id) ?? [];
    list.push({
      id: inv.id,
      invoice_number: inv.invoice_number,
      due_date: inv.due_date,
      total: inv.total,
      balance: balanceCents / 100,
    });
    dueByCustomer.set(inv.customer_id, list);
  }

  const customers: AutopayCustomer[] = [];
  const seen = new Set<string>();
  for (const plan of plans ?? []) {
    const c = (Array.isArray(plan.customer) ? plan.customer[0] : plan.customer) as {
      id: string;
      first_name: string;
      last_name: string;
      status: string;
      stripe_customer_id: string | null;
      card_on_file: boolean | null;
      card_last4: string | null;
      card_brand: string | null;
      card_exp_month: number | null;
      card_exp_year: number | null;
    } | null;
    // A customer with several autopay plans is still one customer.
    if (!c || c.status !== "active" || seen.has(c.id)) continue;
    seen.add(c.id);

    const due = dueByCustomer.get(c.id);
    if (!due) continue;

    const { hasCard, cardExpired } = cardState(c, today);

    customers.push({
      id: c.id,
      first_name: c.first_name,
      last_name: c.last_name,
      stripe_customer_id: c.stripe_customer_id,
      has_card: hasCard,
      card_expired: cardExpired,
      card_last4: c.card_last4,
      card_brand: c.card_brand,
      card_exp_month: c.card_exp_month,
      card_exp_year: c.card_exp_year,
      balance: due.reduce((sum, inv) => sum + toCents(inv.balance), 0) / 100,
      invoices: due,
      charge_status: canAutoCharge(c, today) ? "will_charge" : "fix_payment",
    });
  }

  customers.sort((a, b) =>
    a.charge_status === b.charge_status
      ? b.balance - a.balance
      : a.charge_status === "will_charge" ? -1 : 1
  );

  const ready = customers.filter((c) => c.charge_status === "will_charge");
  const needsFix = customers.filter((c) => c.charge_status === "fix_payment");
  const total = (list: AutopayCustomer[]) => list.reduce((sum, c) => sum + toCents(c.balance), 0) / 100;

  return {
    customers,
    summary: {
      willCharge: ready.length,
      invoiceCount: ready.reduce((count, c) => count + c.invoices.length, 0),
      totalReady: total(ready),
      fixPayment: needsFix.length,
      totalNeedsFix: total(needsFix),
    },
  };
}
