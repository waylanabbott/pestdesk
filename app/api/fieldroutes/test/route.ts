import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getConfig, testConnection } from "@/lib/pestroutes";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { company_id } = await request.json();

  // Verify ownership
  const { data: company } = await supabase
    .from("companies")
    .select("id")
    .eq("id", company_id)
    .eq("user_id", user.id)
    .single();

  if (!company) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const config = await getConfig(company_id);
  if (!config) {
    return NextResponse.json(
      { connected: false, error: "No FieldRoutes credentials configured" },
      { status: 200 }
    );
  }

  const result = await testConnection(config);
  return NextResponse.json(result);
}
