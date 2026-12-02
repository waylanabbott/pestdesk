import { NextRequest, NextResponse } from "next/server";
import { encryptString } from "@/lib/crypto";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { isValidFieldRoutesSubdomain, testConnection } from "@/lib/pestroutes";

export async function POST(request: NextRequest) {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { subdomain, api_key, api_token } = await request.json();

  if (!subdomain || !api_key || !api_token) {
    return NextResponse.json(
      { error: "All fields are required" },
      { status: 400 }
    );
  }

  if (typeof subdomain !== "string" || !isValidFieldRoutesSubdomain(subdomain)) {
    return NextResponse.json(
      { error: "Subdomain should look like yourcompany (from yourcompany.pestroutes.com)" },
      { status: 400 }
    );
  }

  // Save credentials
  const svc = createServiceClient();
  const { error: updateError } = await svc
    .from("companies")
    .update({
      pestroutes_subdomain: subdomain,
      pestroutes_api_key: encryptString(api_key),
      pestroutes_api_token: encryptString(api_token),
    })
    .eq("id", auth.companyId);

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
