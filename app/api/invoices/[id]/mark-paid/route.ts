import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { sendPaymentReceipt } from "@/lib/resend";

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
      .select("company_id, status, total, invoice_number, customer:customers(first_name, last_name, email)")
      .eq("id", id)
      .single();

    if (!invoice || !companyId || invoice.company_id !== companyId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (invoice.status === "paid") {
      return NextResponse.json({ error: "Already paid" }, { status: 400 });
    }

    if (invoice.status === "void") {
      return NextResponse.json({ error: "Cannot pay a voided invoice" }, { status: 400 });
    }

    const body = await request.json();
    const paymentMethod = body.payment_method || "other";
    const paymentRef = body.payment_reference || null;
    const now = new Date().toISOString();

    await svc
      .from("invoices")
      .update({
        status: "paid",
        amount_paid: invoice.total,
        payment_method: paymentMethod,
        payment_reference: paymentRef,
        paid_at: now,
        receipt_sent_at: now,
        updated_at: now,
      })
      .eq("id", id);

    // Send receipt
    const customer = Array.isArray(invoice.customer) ? invoice.customer[0] : invoice.customer;
    if (customer?.email) {
      const { data: co } = await svc.from("companies").select("name, phone").eq("id", companyId).single();
      sendPaymentReceipt(
        { name: `${customer.first_name} ${customer.last_name}`, email: customer.email },
        { invoice_number: invoice.invoice_number, amount: invoice.total, payment_method: paymentMethod, paid_at: now },
        { name: co?.name || "Your pest control company", phone: co?.phone || null }
      ).catch((err) => console.error("[mark-paid] Receipt failed:", err));
    }

    return NextResponse.json({ paid: true });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
