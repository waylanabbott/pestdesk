import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

export async function GET() {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = createServiceClient();
  const company = { id: auth.companyId };

  // Get customers with autopay plans and outstanding balances
  const { data: customers } = await supabase
    .from("customers")
    .select(
      "id, first_name, last_name, email, phone, stripe_customer_id, card_on_file, card_last4, card_brand, card_exp_month, card_exp_year, status"
    )
    .eq("company_id", company.id)
    .eq("status", "active");

  if (!customers?.length) {
    return NextResponse.json({ customers: [], summary: { willCharge: 0, fixPayment: 0, totalReady: 0, totalNeedsFix: 0 } });
  }

  const customerIds = customers.map((c) => c.id);

  // Get autopay plans for these customers
  const { data: plans } = await supabase
    .from("service_plans")
    .select("customer_id, auto_charge, price, status")
    .in("customer_id", customerIds)
    .eq("status", "active")
    .eq("auto_charge", true);

  const autopayCustomerIds = new Set(
    (plans ?? []).map((p) => p.customer_id)
  );

  // Get outstanding invoices (sent or overdue)
  const { data: invoices } = await supabase
    .from("invoices")
    .select("id, customer_id, total, amount_paid, status, due_date, invoice_number")
    .eq("company_id", company.id)
    .in("status", ["sent", "overdue"])
    .in("customer_id", customerIds);

  // Build balance map per customer
  const balanceMap = new Map<string, { total: number; invoices: Array<{ id: string; invoice_number: string; total: number; amount_paid: number; status: string; due_date: string | null }> }>();
  for (const inv of invoices ?? []) {
    const balance = inv.total - inv.amount_paid;
    if (balance <= 0) continue;
    if (!balanceMap.has(inv.customer_id)) {
      balanceMap.set(inv.customer_id, { total: 0, invoices: [] });
    }
    const entry = balanceMap.get(inv.customer_id)!;
    entry.total += balance;
    entry.invoices.push(inv);
  }

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const result = customers
    .filter((c) => autopayCustomerIds.has(c.id) || balanceMap.has(c.id))
    .map((c) => {
      const hasCard = c.card_on_file && c.stripe_customer_id;
      const cardExpired =
        c.card_exp_year && c.card_exp_month
          ? c.card_exp_year < currentYear ||
            (c.card_exp_year === currentYear && c.card_exp_month < currentMonth)
          : false;

      const hasAutopay = autopayCustomerIds.has(c.id);
      const balanceInfo = balanceMap.get(c.id);
      const balance = balanceInfo?.total ?? 0;

      let chargeStatus: "will_charge" | "fix_payment" | "no_balance" = "no_balance";
      if (balance > 0) {
        chargeStatus = hasCard && !cardExpired ? "will_charge" : "fix_payment";
      }

      return {
        id: c.id,
        first_name: c.first_name,
        last_name: c.last_name,
        email: c.email,
        phone: c.phone,
        has_card: !!hasCard,
        card_expired: cardExpired,
        card_last4: c.card_last4,
        card_brand: c.card_brand,
        card_exp_month: c.card_exp_month,
        card_exp_year: c.card_exp_year,
        has_autopay: hasAutopay,
        balance,
        invoices: balanceInfo?.invoices ?? [],
        charge_status: chargeStatus,
      };
    })
    .filter((c) => c.balance > 0)
    .sort((a, b) => {
      if (a.charge_status === "will_charge" && b.charge_status !== "will_charge") return -1;
      if (a.charge_status !== "will_charge" && b.charge_status === "will_charge") return 1;
      return b.balance - a.balance;
    });

  const summary = {
    willCharge: result.filter((c) => c.charge_status === "will_charge").length,
    fixPayment: result.filter((c) => c.charge_status === "fix_payment").length,
    totalReady: result
      .filter((c) => c.charge_status === "will_charge")
      .reduce((s, c) => s + c.balance, 0),
    totalNeedsFix: result
      .filter((c) => c.charge_status === "fix_payment")
      .reduce((s, c) => s + c.balance, 0),
  };

  return NextResponse.json({ customers: result, summary });
}
