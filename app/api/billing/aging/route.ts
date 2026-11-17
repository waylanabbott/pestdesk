import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { dayKey } from "@/lib/lead-metrics";
import { OPEN_INVOICE_STATUSES, daysOverdue as daysPastDue } from "@/lib/invoice-status";

export async function GET() {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = createServiceClient();
  const company = { id: auth.companyId };

  const { data: invoices } = await supabase
    .from("invoices")
    .select(
      "id, customer_id, total, amount_paid, status, due_date, invoice_number, customer:customers(id, first_name, last_name)"
    )
    .eq("company_id", company.id)
    .in("status", OPEN_INVOICE_STATUSES);

  const { data: companyRow } = await supabase
    .from("companies")
    .select("timezone")
    .eq("id", company.id)
    .single();
  const today = dayKey(new Date(), companyRow?.timezone);
  // "current" means not yet overdue. An invoice one day late is in days1to30.
  const buckets = {
    current: { amount: 0, count: 0 },
    days1to30: { amount: 0, count: 0 },
    days31to60: { amount: 0, count: 0 },
    days61to90: { amount: 0, count: 0 },
    over90: { amount: 0, count: 0 },
  };
  let totalOwed = 0;

  const rows: Array<{
    id: string;
    invoice_number: string;
    customer_id: string;
    customer_name: string;
    balance: number;
    due_date: string | null;
    days_overdue: number;
    bucket: string;
  }> = [];

  for (const inv of invoices ?? []) {
    const balance = inv.total - inv.amount_paid;
    if (balance <= 0) continue;

    totalOwed += balance;

    const daysOverdue = daysPastDue(inv, today);

    let bucket: keyof typeof buckets = "current";
    if (daysOverdue > 90) bucket = "over90";
    else if (daysOverdue > 60) bucket = "days61to90";
    else if (daysOverdue > 30) bucket = "days31to60";
    else if (daysOverdue > 0) bucket = "days1to30";

    buckets[bucket].amount += balance;
    buckets[bucket].count++;

    const customer = Array.isArray(inv.customer)
      ? inv.customer[0]
      : inv.customer;

    rows.push({
      id: inv.id,
      invoice_number: inv.invoice_number,
      customer_id: inv.customer_id,
      customer_name: customer
        ? `${customer.first_name} ${customer.last_name}`
        : "Unknown",
      balance,
      due_date: inv.due_date,
      days_overdue: daysOverdue,
      bucket,
    });
  }

  rows.sort((a, b) => b.days_overdue - a.days_overdue);

  return NextResponse.json({ totalOwed, buckets, rows });
}
