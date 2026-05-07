import { NextResponse } from "next/server";
import { getCompanyForDashboard } from "@/lib/admin";
import { fetchBusinessProfile } from "@/lib/google-business";

export async function POST() {
  const { supabase, company } = await getCompanyForDashboard();

  const profile = await fetchBusinessProfile(company.id);
  if (!profile) {
    return NextResponse.json(
      { error: "Could not fetch business profile. Make sure Google Business Profile is connected." },
      { status: 422 }
    );
  }

  // Build service area text from GBP data
  const serviceAreaText = profile.service_area.length > 0
    ? profile.service_area.join(", ")
    : null;

  // Find earliest open and latest close from hours
  let serviceStart: string | null = null;
  let serviceEnd: string | null = null;
  if (profile.hours.length > 0) {
    const opens = profile.hours.map((h) => h.open).sort();
    const closes = profile.hours.map((h) => h.close).sort();
    serviceStart = opens[0];
    serviceEnd = closes[closes.length - 1];
  }

  // Build update payload — only set fields that have data
  const update: Record<string, unknown> = {};
  if (profile.phone && !company.phone) update.phone = profile.phone;
  if (profile.website) update.website_url = profile.website;
  if (profile.description && !company.company_context) {
    update.company_context = profile.description;
  }
  if (serviceAreaText && !company.service_area) {
    update.service_area = serviceAreaText;
  }
  if (serviceStart) update.service_start_time = serviceStart;
  if (serviceEnd) update.service_end_time = serviceEnd;

  if (Object.keys(update).length > 0) {
    await supabase.from("companies").update(update).eq("id", company.id);
  }

  return NextResponse.json({
    profile,
    applied: Object.keys(update),
  });
}
