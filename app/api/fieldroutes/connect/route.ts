import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { testConnection } from "@/lib/pestroutes";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { company_id, subdomain, api_key, api_token } = await request.json();

  if (!company_id || !subdomain || !api_key || !api_token) {
    return NextResponse.json(
      { error: "All fields are required" },
      { status: 400 }
    );
  }

  // Save credentials
  const { error: updateError } = await supabase
    .from("companies")
    .update({
      pestroutes_subdomain: subdomain,
      pestroutes_api_key: api_key,
      pestroutes_api_token: api_token,
    })
    .eq("id", company_id)
    .eq("user_id", user.id);

  if (updateError) {
    return NextResponse.json(
      { error: "Failed to save credentials" },
      { status: 500 }
    );
  }

  // Test connection
  const result = await testConnection({
    subdomain,
    authenticationKey: api_key,
    authenticationToken: api_token,
  });

  return NextResponse.json({
    connected: result.connected,
    officeName: result.officeName,
    connectionError: result.error,
  });
}
