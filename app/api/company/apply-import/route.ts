import { NextResponse } from "next/server";
import { getCompanyForDashboard } from "@/lib/admin";

const ALLOWED_FIELDS = new Set([
  "phone",
  "service_area",
  "service_start_time",
  "service_end_time",
  "company_context",
]);

export async function POST(req: Request) {
  const { supabase, company } = await getCompanyForDashboard();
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

  await supabase.from("companies").update(update).eq("id", company.id);

  return NextResponse.json({ success: true, applied: Object.keys(update) });
}
