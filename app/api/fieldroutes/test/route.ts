import { NextRequest, NextResponse } from "next/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { getConfig, testConnection } from "@/lib/pestroutes";

export async function POST(request: NextRequest) {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const config = await getConfig(auth.companyId);
  if (!config) {
    return NextResponse.json(
      { connected: false, error: "No FieldRoutes credentials configured" },
      { status: 200 }
    );
  }

  const result = await testConnection(config);
  return NextResponse.json(result);
}
