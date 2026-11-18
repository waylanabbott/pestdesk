import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { fetchBusinessProfile } from "@/lib/google-business";

export async function POST() {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const supabase = createServiceClient();
  const { data: company } = await supabase
    .from("companies")
    .select("id, phone, service_area, service_start_time, service_end_time, company_context, website_url")
    .eq("id", auth.companyId)
    .single();
  if (!company) return NextResponse.json({ error: "Company not found" }, { status: 404 });

  // Fetch the profile and return it for review
  const profile = await fetchBusinessProfile(company.id);
  if (!profile) {
    return NextResponse.json(
      { error: "Could not fetch business profile. Make sure Google Business Profile is connected." },
      { status: 422 }
    );
  }

  const serviceAreaText = profile.service_area.length > 0
    ? profile.service_area.join(", ")
    : null;

  let serviceStart: string | null = null;
  let serviceEnd: string | null = null;
  if (profile.hours.length > 0) {
    const opens = profile.hours.map((h) => h.open).sort();
    const closes = profile.hours.map((h) => h.close).sort();
    serviceStart = opens[0];
    serviceEnd = closes[closes.length - 1];
  }

  // Build list of changes that would be made, flagging conflicts
  const changes: Array<{
    field: string;
    label: string;
    current: string | null;
    incoming: string | null;
    conflict: boolean;
    db_field: string;
  }> = [];

  function addChange(field: string, label: string, current: string | null, incoming: string | null, dbField: string) {
    if (!incoming) return;
    const conflict = !!current && current !== incoming;
    changes.push({ field, label, current, incoming, conflict, db_field: dbField });
  }

  addChange("phone", "Phone", company.phone ?? null, profile.phone, "phone");
  addChange("service_area", "Service Area", company.service_area ?? null, serviceAreaText, "service_area");
  addChange("service_start_time", "Service Start", company.service_start_time ?? null, serviceStart, "service_start_time");
  addChange("service_end_time", "Service End", company.service_end_time ?? null, serviceEnd, "service_end_time");
  addChange("company_context", "Business Info", company.company_context ?? null, profile.description, "company_context");

  // Auto-apply non-conflicting changes (empty fields)
  const autoApply: Record<string, unknown> = {};
  for (const change of changes) {
    if (!change.conflict) {
      autoApply[change.db_field] = change.incoming;
    }
  }
  if (profile.website) autoApply.website_url = profile.website;

  if (Object.keys(autoApply).length > 0) {
    const { error } = await supabase.from("companies").update(autoApply).eq("id", company.id);
    if (error) {
      console.error("[gbp-import] Update failed:", error);
      return NextResponse.json(
        { error: "The Google profile was read, but its details could not be saved" },
        { status: 500 }
      );
    }
  }

  const conflicts = changes.filter((c) => c.conflict);

  return NextResponse.json({
    profile,
    auto_applied: Object.keys(autoApply),
    conflicts,
  });
}
