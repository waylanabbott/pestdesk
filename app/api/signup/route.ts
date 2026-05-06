import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { user_id, name, slug, email } = body;

  if (!user_id || !name || !slug || !email) {
    return NextResponse.json(
      { error: "Missing required fields" },
      { status: 400 }
    );
  }

  const supabase = createServiceClient();

  // Auto-confirm the user's email so they can log in immediately
  await supabase.auth.admin.updateUserById(user_id, {
    email_confirm: true,
  });

  const { error } = await supabase.from("companies").insert({
    user_id,
    name,
    slug,
    email,
  });

  if (error) {
    console.error("[signup] Failed to create company:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
