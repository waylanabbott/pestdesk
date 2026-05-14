import { NextRequest, NextResponse } from "next/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { importFromFieldRoutes } from "@/lib/pestroutes";

export async function POST(request: NextRequest) {
  const auth = await getAuthedCompanyId();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { customers, service_plans, visits, invoices } =
    await request.json();

  const result = await importFromFieldRoutes(auth.companyId, {
    customers: customers !== false,
    servicePlans: service_plans !== false,
    visits: visits !== false,
    invoices: invoices !== false,
  });

  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json(result);
}
