import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { dayKey, shiftDay } from "@/lib/lead-metrics";
import { OPEN_INVOICE_STATUSES, isInvoiceOverdue } from "@/lib/invoice-status";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();

  // Get companies with late fees enabled
  const { data: companies } = await supabase
    .from("companies")
    .select("id, timezone, late_fee_enabled, late_fee_days, late_fee_amount, late_fee_type, default_tax_rate")
    .eq("late_fee_enabled", true);

  if (!companies?.length) {
    return NextResponse.json({ applied: 0 });
  }

  const now = new Date();
  let applied = 0;
  let failed = 0;

  for (const company of companies) {
    // A fee is due once an invoice has been overdue for the grace period:
    // the shared overdue check, asked as of `late_fee_days` days ago in the
    // company's timezone.
    const cutoff = shiftDay(dayKey(now, company.timezone), -(company.late_fee_days ?? 30));

    const { data: candidates } = await supabase
      .from("invoices")
      .select("id, status, total, subtotal, tax_rate, tax_amount, due_date, invoice_number")
      .eq("company_id", company.id)
      .in("status", OPEN_INVOICE_STATUSES)
      .eq("late_fee_applied", false)
      .lt("due_date", cutoff);

    const invoices = (candidates ?? []).filter((inv) => isInvoiceOverdue(inv, cutoff));
    if (!invoices.length) continue;

    for (const inv of invoices) {
      let feeAmount = company.late_fee_amount ?? 25;
      if (company.late_fee_type === "percent") {
        feeAmount = inv.subtotal * (feeAmount / 100);
      }
      feeAmount = Math.round(feeAmount * 100) / 100;

      const newTotal = inv.total + feeAmount;

      const { error: feeError } = await supabase
        .from("invoices")
        .update({
          late_fee_applied: true,
          late_fee_amount: feeAmount,
          total: newTotal,
          status: "overdue",
          updated_at: now.toISOString(),
        })
        .eq("id", inv.id);
      // Nothing changed on this invoice; the next run tries it again.
      if (feeError) {
        console.error("[late-fees] Applying the fee failed:", { invoice_id: inv.id, error: feeError });
        failed++;
        continue;
      }

      // Add late fee as a line item
      const { error: itemError } = await supabase.from("invoice_line_items").insert({
        invoice_id: inv.id,
        description: `Late fee — ${company.late_fee_type === "percent" ? `${company.late_fee_amount}%` : `$${feeAmount.toFixed(2)}`}`,
        quantity: 1,
        unit_price: feeAmount,
        total: feeAmount,
      });
      // The total already includes the fee; only the line explaining it is missing.
      if (itemError) {
        console.error("[late-fees] Fee applied but its line item was not saved:", {
          invoice_id: inv.id,
          fee: feeAmount,
          error: itemError,
        });
        failed++;
      }

      applied++;
    }
  }

  return NextResponse.json({ applied, failed });
}
