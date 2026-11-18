import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

// The only company settings this route may change, each with its own check.
// Anything else in the body (a company_id included) is ignored: the company
// is always the signed-in one.
const ALLOWED_FIELDS: Record<string, (value: unknown) => boolean> = {
  late_fee_enabled: (v) => typeof v === "boolean",
  late_fee_days: (v) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 365,
  late_fee_amount: (v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 10000,
  late_fee_type: (v) => v === "flat" || v === "percent",
};

// PATCH: update the signed-in company's settings.
export async function PATCH(request: Request) {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    for (const [field, isValid] of Object.entries(ALLOWED_FIELDS)) {
      if (!(field in body)) continue;
      if (!isValid(body[field])) {
        return NextResponse.json({ error: `Invalid value for ${field}` }, { status: 400 });
      }
      updates[field] = body[field];
    }
    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "Nothing to change" }, { status: 400 });
    }

    const db = createServiceClient();
    if (updates.late_fee_type === "percent" || updates.late_fee_amount !== undefined) {
      // A percentage fee cannot be more than 100, whichever of the two fields changed.
      const { data: current, error: readError } = await db
        .from("companies")
        .select("late_fee_type, late_fee_amount")
        .eq("id", auth.companyId)
        .single();
      if (readError) {
        console.error("[company] Reading late fee settings failed:", readError);
        return NextResponse.json({ error: "Could not save the settings" }, { status: 500 });
      }
      const type = updates.late_fee_type ?? current.late_fee_type;
      const amount = (updates.late_fee_amount ?? current.late_fee_amount ?? 0) as number;
      if (type === "percent" && amount > 100) {
        return NextResponse.json({ error: "A percentage fee cannot be more than 100" }, { status: 400 });
      }
    }

    const { data, error } = await db
      .from("companies")
      .update(updates)
      .eq("id", auth.companyId)
      .select("late_fee_enabled, late_fee_days, late_fee_amount, late_fee_type")
      .maybeSingle();

    if (error || !data) {
      console.error("[company] Update failed:", error);
      return NextResponse.json({ error: "Could not save the settings" }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("[company] Error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
