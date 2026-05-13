import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";

async function getCompanyId(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase.from("companies").select("id").eq("user_id", userId).single();
  return data?.id ?? null;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const companyId = await getCompanyId(supabase, user.id);
    const svc = createServiceClient();

    const { data: invoice } = await svc
      .from("invoices")
      .select("company_id, status, total, subtotal, amount_paid, discount_amount, credit_applied")
      .eq("id", id)
      .single();

    if (!invoice || !companyId || invoice.company_id !== companyId) {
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

      await svc.from("invoice_line_items").insert({
        invoice_id: id,
        description: description || "Discount",
        quantity: 1,
        unit_price: -amount,
        total: -amount,
      });

      await svc
        .from("invoices")
        .update({
          discount_amount: newDiscount,
          total: newTotal,
          updated_at: now,
        })
        .eq("id", id);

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

      await svc.from("invoices").update(updates).eq("id", id);

      return NextResponse.json({ applied: true, remaining: Math.max(0, remaining) });
    }

    return NextResponse.json({ error: "Invalid type — use 'discount' or 'credit'" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
