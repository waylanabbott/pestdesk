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
      .select("id, name")
      .eq("id", company_id)
      .single();

    if (companyError || !company) {
      return NextResponse.json(
        { error: "Company not found" },
        { status: 404 }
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
