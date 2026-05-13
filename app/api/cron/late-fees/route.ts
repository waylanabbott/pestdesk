import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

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
    .select("id, late_fee_enabled, late_fee_days, late_fee_amount, late_fee_type, default_tax_rate")
    .eq("late_fee_enabled", true);

  if (!companies?.length) {
    return NextResponse.json({ applied: 0 });
  }

  const now = new Date();
  let applied = 0;

  for (const company of companies) {
    const cutoffDate = new Date(now);
    cutoffDate.setDate(cutoffDate.getDate() - (company.late_fee_days ?? 30));
    const cutoff = cutoffDate.toISOString().split("T")[0];

    // Find overdue invoices that haven't had a late fee applied yet
    const { data: invoices } = await supabase
      .from("invoices")
      .select("id, total, subtotal, tax_rate, tax_amount, due_date, invoice_number")
      .eq("company_id", company.id)
      .in("status", ["sent", "overdue"])
      .eq("late_fee_applied", false)
      .lt("due_date", cutoff);

    if (!invoices?.length) continue;

    for (const inv of invoices) {
      let feeAmount = company.late_fee_amount ?? 25;
      if (company.late_fee_type === "percent") {
        feeAmount = inv.subtotal * (feeAmount / 100);
      }
      feeAmount = Math.round(feeAmount * 100) / 100;

      const newTotal = inv.total + feeAmount;

      await supabase
        .from("invoices")
        .update({
          late_fee_applied: true,
          late_fee_amount: feeAmount,
          total: newTotal,
          status: "overdue",
          updated_at: now.toISOString(),
        })
        .eq("id", inv.id);

      // Add late fee as a line item
      await supabase.from("invoice_line_items").insert({
        invoice_id: inv.id,
        description: `Late fee — ${company.late_fee_type === "percent" ? `${company.late_fee_amount}%` : `$${feeAmount.toFixed(2)}`}`,
        quantity: 1,
        unit_price: feeAmount,
        total: feeAmount,
      });

      applied++;
    }
  }

  return NextResponse.json({ applied });
}
