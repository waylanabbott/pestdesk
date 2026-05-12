import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { COMMON_CHEMICALS } from "@/lib/types";

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: company } = await supabase
      .from("companies")
      .select("id")
      .eq("user_id", user.id)
      .single();

    if (!company)
      return NextResponse.json({ error: "No company" }, { status: 403 });

    const { data: existing } = await supabase
      .from("products")
      .select("epa_number")
      .eq("company_id", company.id);

    const existingEpas = new Set(
      (existing ?? []).map((p) => p.epa_number).filter(Boolean)
    );

    const toInsert = COMMON_CHEMICALS.filter(
      (c) => !existingEpas.has(c.epa_number)
    ).map((c) => ({
      company_id: company.id,
      name: c.name,
      active_ingredient: c.active_ingredient,
      epa_number: c.epa_number,
      category: "insecticide",
      unit: "oz",
    }));

    if (!toInsert.length) {
      return NextResponse.json({ seeded: 0, message: "All defaults already exist" });
    }

    const { error } = await supabase.from("products").insert(toInsert);

    if (error)
      return NextResponse.json({ error: "Seed failed" }, { status: 500 });

    return NextResponse.json({ seeded: toInsert.length });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
