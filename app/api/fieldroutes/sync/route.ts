import { NextRequest, NextResponse } from "next/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { syncLeadToFieldRoutes } from "@/lib/pestroutes";

export async function POST(request: NextRequest) {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { lead_id } = await request.json();

  if (!lead_id) {
    return NextResponse.json(
      { error: "lead_id required" },
      { status: 400 }
    );
  }

  const result = await syncLeadToFieldRoutes(auth.companyId, lead_id);

  if (!result.success) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json(result);
}
