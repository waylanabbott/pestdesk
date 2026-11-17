import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

// POST: move a draft invoice to "sent" without emailing the customer or
// creating anything in Stripe. For invoices handed over in person or sent
// some other way.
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
      .select("company_id, status")
      .eq("id", id)
      .single();

    if (!invoice || invoice.company_id !== auth.companyId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (invoice.status !== "draft") {
      return NextResponse.json(
        { error: "Only a draft invoice can be marked as sent" },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const { error } = await svc
      .from("invoices")
      .update({ status: "sent", sent_at: now, updated_at: now })
      .eq("id", id)
      .eq("status", "draft");

    if (error) {
      console.error("[invoice-mark-sent] Update failed:", error);
      return NextResponse.json({ error: "Could not mark the invoice as sent" }, { status: 500 });
    }

    return NextResponse.json({ sent: true, email_sent: false });
  } catch (err) {
    console.error("Invoice mark-sent error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
