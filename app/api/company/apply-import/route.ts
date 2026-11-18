import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

const ALLOWED_FIELDS = new Set([
  "phone",
  "service_area",
  "service_start_time",
  "service_end_time",
  "company_context",
]);

export async function POST(req: Request) {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = createServiceClient();
  const company = { id: auth.companyId };
  const body = await req.json();

  if (!body.updates || typeof body.updates !== "object") {
    return NextResponse.json({ error: "Missing updates" }, { status: 400 });
  }

  const update: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(body.updates)) {
    if (ALLOWED_FIELDS.has(field)) {
      update[field] = value;
    }
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ success: true, applied: [] });
  }

  const { error } = await supabase.from("companies").update(update).eq("id", company.id);
  if (error) {
    console.error("[apply-import] Update failed:", error);
    return NextResponse.json({ error: "Could not save the imported details" }, { status: 500 });
  }

  return NextResponse.json({ success: true, applied: Object.keys(update) });
}
