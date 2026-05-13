import { NextResponse } from "next/server";
import { getCompanyForDashboard } from "@/lib/admin";

export async function GET() {
  const { supabase, company } = await getCompanyForDashboard();

  const { data: zones, error } = await supabase
    .from("route_zones")
    .select("*")
    .eq("company_id", company.id)
    .order("name");

  if (error) {
    return NextResponse.json({ error: "Operation failed" }, { status: 500 });
  }

  return NextResponse.json({
    zones: zones ?? [],
    service_start_time: company.service_start_time ?? "08:00",
    service_end_time: company.service_end_time ?? "17:00",
    appointment_window_minutes: company.appointment_window_minutes ?? 120,
  });
}

export async function POST(req: Request) {
  const { supabase, company } = await getCompanyForDashboard();
  const body = await req.json();

  if (body.type === "update_hours") {
    const { error } = await supabase
      .from("companies")
      .update({
        service_start_time: body.service_start_time,
        service_end_time: body.service_end_time,
        appointment_window_minutes: body.appointment_window_minutes,
      })
      .eq("id", company.id);

    if (error) {
      return NextResponse.json({ error: "Operation failed" }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  }

  if (body.type === "create_zone") {
    const { error } = await supabase.from("route_zones").insert({
      company_id: company.id,
      name: body.name,
      zip_codes: body.zip_codes,
      schedule_days: body.schedule_days,
      week_type: body.week_type ?? "every",
    });

    if (error) {
      return NextResponse.json({ error: "Operation failed" }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  }

  if (body.type === "update_zone") {
    const { error } = await supabase
      .from("route_zones")
      .update({
        name: body.name,
        zip_codes: body.zip_codes,
        schedule_days: body.schedule_days,
        week_type: body.week_type,
      })
      .eq("id", body.id)
      .eq("company_id", company.id);

    if (error) {
      return NextResponse.json({ error: "Operation failed" }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  }

  if (body.type === "delete_zone") {
    const { error } = await supabase
      .from("route_zones")
      .delete()
      .eq("id", body.id)
      .eq("company_id", company.id);

    if (error) {
      return NextResponse.json({ error: "Operation failed" }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
