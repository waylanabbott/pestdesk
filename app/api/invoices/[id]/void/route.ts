import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { voidStripeInvoice } from "@/lib/stripe-connect";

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
      .select("company_id, status, stripe_invoice_id")
      .eq("id", id)
      .single();

    if (!invoice || invoice.company_id !== auth.companyId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (invoice.status === "paid" || invoice.status === "void") {
      return NextResponse.json({ error: "Cannot void " + invoice.status + " invoice" }, { status: 400 });
    }

    if (invoice.stripe_invoice_id) {
      const { data: company } = await svc
        .from("companies")
        .select("stripe_connect_account_id")
        .eq("id", auth.companyId)
        .single();

      if (company?.stripe_connect_account_id) {
        try {
          await voidStripeInvoice(invoice.stripe_invoice_id, company.stripe_connect_account_id);
        } catch (err) {
          console.error("[invoice-void] Stripe void failed:", err);
        }
      }
    }

    const { error: voidError } = await svc
      .from("invoices")
      .update({ status: "void", updated_at: new Date().toISOString() })
      .eq("id", id);
    if (voidError) {
      console.error("[invoice-void] Update failed:", voidError);
      return NextResponse.json({ error: "Could not void the invoice" }, { status: 500 });
    }

    return NextResponse.json({ voided: true });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
