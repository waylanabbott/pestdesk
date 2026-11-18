import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { getAutopayDue } from "@/lib/autopay";

// GET: what "Charge all" would charge right now (see lib/autopay.ts).
export async function GET() {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { customers, summary } = await getAutopayDue(createServiceClient(), auth.companyId);
    return NextResponse.json({
      // The Stripe id stays on the server.
      customers: customers.map((customer) => ({ ...customer, stripe_customer_id: undefined })),
      summary,
    });
  } catch (err) {
    console.error("[autopay] Loading due invoices failed:", err);
    return NextResponse.json({ error: "Could not load AutoPay" }, { status: 500 });
  }
}
