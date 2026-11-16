import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { sendPaymentReceipt } from "@/lib/resend";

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
      .select("company_id, status, total, invoice_number, customer:customers(first_name, last_name, email)")
      .eq("id", id)
      .single();

    if (!invoice || invoice.company_id !== auth.companyId) {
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

    const { error: saveError } = await svc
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

    if (saveError) {
      console.error("[mark-paid] Invoice update failed:", saveError);
      return NextResponse.json({ error: "Could not save payment" }, { status: 500 });
    }

    // Send receipt
    const customer = Array.isArray(invoice.customer) ? invoice.customer[0] : invoice.customer;
    if (customer?.email) {
      const { data: co } = await svc.from("companies").select("name, phone").eq("id", auth.companyId).single();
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
