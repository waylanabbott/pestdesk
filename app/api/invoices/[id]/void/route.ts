import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { isConnectConfigured, voidStripeInvoice } from "@/lib/stripe-connect";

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
      .select("company_id, status, stripe_invoice_id")
      .eq("id", id)
      .single();

    if (!invoice || !companyId || invoice.company_id !== companyId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (invoice.status === "paid" || invoice.status === "void") {
      return NextResponse.json({ error: "Cannot void " + invoice.status + " invoice" }, { status: 400 });
    }

    if (isConnectConfigured() && invoice.stripe_invoice_id) {
      try {
        await voidStripeInvoice(invoice.stripe_invoice_id);
      } catch (err) {
        console.error("[invoice-void] Stripe void failed:", err);
      }
    }

    await svc
      .from("invoices")
      .update({ status: "void", updated_at: new Date().toISOString() })
      .eq("id", id);

    return NextResponse.json({ voided: true });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
