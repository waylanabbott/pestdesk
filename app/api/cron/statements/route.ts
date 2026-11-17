import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendMonthlyStatement } from "@/lib/resend";
import { dayKey } from "@/lib/lead-metrics";
import { displayInvoiceStatus } from "@/lib/invoice-status";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();

  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonth = new Date(firstOfMonth);
  lastMonth.setMonth(lastMonth.getMonth() - 1);

  const periodStart = lastMonth.toISOString().split("T")[0];
  const periodEnd = new Date(firstOfMonth.getTime() - 1).toISOString().split("T")[0];
  const periodLabel = lastMonth.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  const { data: companies } = await supabase
    .from("companies")
    .select("id, name, phone, timezone")
    .not("id", "is", null);

  if (!companies?.length) {
    return NextResponse.json({ sent: 0 });
  }

  let sent = 0;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://pestdesk.vercel.app";

  for (const company of companies) {
    const today = dayKey(new Date(), company.timezone);
    const { data: customers } = await supabase
      .from("customers")
      .select("id, first_name, last_name, email, portal_token")
      .eq("company_id", company.id)
      .not("email", "is", null);

    if (!customers?.length) continue;

    for (const cust of customers) {
      if (!cust.email) continue;

      const { data: invoices } = await supabase
        .from("invoices")
        .select("invoice_number, status, due_date, total, amount_paid, created_at, paid_at, payment_method")
        .eq("customer_id", cust.id)
        .gte("created_at", `${periodStart}T00:00:00`)
        .lte("created_at", `${periodEnd}T23:59:59`)
        .order("created_at");

      const { data: priorUnpaid } = await supabase
        .from("invoices")
        .select("total, amount_paid")
        .eq("customer_id", cust.id)
        .lt("created_at", `${periodStart}T00:00:00`)
        .in("status", ["sent", "overdue"]);

      const openingBalance = (priorUnpaid ?? []).reduce(
        (sum, inv) => sum + (inv.total - (inv.amount_paid ?? 0)),
        0
      );

      if (!invoices?.length && openingBalance <= 0) continue;

      const totalCharges = (invoices ?? []).reduce((sum, inv) => sum + inv.total, 0);

      const payments: { date: string; amount: number; method: string }[] = [];
      for (const inv of invoices ?? []) {
        if (inv.amount_paid > 0 && inv.paid_at) {
          payments.push({
            date: new Date(inv.paid_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
            amount: inv.amount_paid,
            method: inv.payment_method ?? "payment",
          });
        }
      }
      const totalPayments = payments.reduce((sum, p) => sum + p.amount, 0);
      const closingBalance = openingBalance + totalCharges - totalPayments;

      const portalUrl = cust.portal_token ? `${appUrl}/portal/${cust.portal_token}` : null;

      await sendMonthlyStatement(
        { name: `${cust.first_name} ${cust.last_name}`, email: cust.email },
        {
          period: periodLabel,
          invoices: (invoices ?? []).map((inv) => ({
            invoice_number: inv.invoice_number,
            date: new Date(inv.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
            amount: inv.total,
            status: displayInvoiceStatus(inv, today),
          })),
          payments,
          opening_balance: openingBalance,
          total_charges: totalCharges,
          total_payments: totalPayments,
          closing_balance: closingBalance,
        },
        { name: company.name, phone: company.phone },
        portalUrl
      );

      sent++;
    }
  }

  return NextResponse.json({ sent });
}
