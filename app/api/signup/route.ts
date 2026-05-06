import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { name, slug, email, password } = body;

  if (!name || !slug || !email || !password) {
    return NextResponse.json(
      { error: "Missing required fields" },
      { status: 400 }
    );
  }

  const supabase = createServiceClient();

  const { data: authData, error: authError } =
    await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

  if (authError) {
    console.error("[signup] Failed to create user:", authError);
    return NextResponse.json({ error: authError.message }, { status: 500 });
  }

  const { error } = await supabase.from("companies").insert({
    user_id: authData.user.id,
    name,
    slug,
    email,
  });

  if (error) {
    console.error("[signup] Failed to create company:", error);
    await supabase.auth.admin.deleteUser(authData.user.id);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
