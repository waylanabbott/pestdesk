import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const svc = createServiceClient();

    const { data: invoice } = await svc
      .from("invoices")
      .select("company_id, status, total, subtotal, amount_paid, discount_amount, credit_applied")
      .eq("id", id)
      .single();

    if (!invoice || invoice.company_id !== auth.companyId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (invoice.status === "void") {
      return NextResponse.json({ error: "Cannot adjust voided invoice" }, { status: 400 });
    }

    const body = await request.json();
    const { type, amount, description } = body;

    if (!type || !amount || amount <= 0) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }

    const now = new Date().toISOString();

    if (type === "discount") {
      const newDiscount = (invoice.discount_amount ?? 0) + amount;
      const newTotal = Math.max(0, invoice.total - amount);

      const { error: lineError } = await svc.from("invoice_line_items").insert({
        invoice_id: id,
        description: description || "Discount",
        quantity: 1,
        unit_price: -amount,
        total: -amount,
      });

      if (lineError) {
        console.error("[invoice-credit] Discount line insert failed:", lineError);
        return NextResponse.json({ error: "Could not apply discount" }, { status: 500 });
      }

      const { error: discountError } = await svc
        .from("invoices")
        .update({
          discount_amount: newDiscount,
          total: newTotal,
          updated_at: now,
        })
        .eq("id", id);

      if (discountError) {
        console.error("[invoice-credit] Discount update failed:", discountError);
        return NextResponse.json({ error: "Could not apply discount" }, { status: 500 });
      }

      return NextResponse.json({ applied: true, new_total: newTotal });
    }

    if (type === "credit") {
      const newCredit = (invoice.credit_applied ?? 0) + amount;
      const newAmountPaid = (invoice.amount_paid ?? 0) + amount;
      const remaining = invoice.total - newAmountPaid;

      const updates: Record<string, unknown> = {
        credit_applied: newCredit,
        amount_paid: newAmountPaid,
        updated_at: now,
      };

      if (remaining <= 0) {
        updates.status = "paid";
        updates.paid_at = now;
        updates.payment_method = "credit";
      }

      const { error: creditError } = await svc.from("invoices").update(updates).eq("id", id);

      if (creditError) {
        console.error("[invoice-credit] Credit update failed:", creditError);
        return NextResponse.json({ error: "Could not apply credit" }, { status: 500 });
      }

      return NextResponse.json({ applied: true, remaining: Math.max(0, remaining) });
    }

    return NextResponse.json({ error: "Invalid type — use 'discount' or 'credit'" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
