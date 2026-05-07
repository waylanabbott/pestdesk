import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ company_id: string }> }
) {
  const { company_id } = await params;

  try {
    const supabase = createServiceClient();

    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select("id, name, phone, plan, created_at")
      .eq("id", company_id)
      .single();

    if (companyError || !company) {
      return NextResponse.json(
        { error: "Company not found" },
        { status: 404 }
      );
    }

    // Check trial / subscription status
    const daysSinceCreation =
      (Date.now() - new Date(company.created_at).getTime()) / (1000 * 60 * 60 * 24);

    if (!company.plan && daysSinceCreation > 14) {
      return NextResponse.json(
        {
          error: "subscription_required",
          message: "Trial expired",
          company_name: company.name,
          company_phone: company.phone,
        },
        { status: 402 }
      );
    }

    const { data: services } = await supabase
      .from("services")
      .select("name, base_price")
      .eq("company_id", company_id)
      .eq("active", true);

    return NextResponse.json({
      company_name: company.name,
      services: services ?? [],
    });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
