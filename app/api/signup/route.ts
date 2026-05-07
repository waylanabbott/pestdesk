import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendWelcomeEmail } from "@/lib/resend";

function friendlyError(raw: string): string {
  if (raw.includes("companies_slug_key")) {
    return "A company with that name already exists. Try a different name.";
  }
  if (raw.includes("users_email_key") || raw.includes("already been registered") || raw.includes("already exists")) {
    return "An account with that email already exists. Try signing in instead.";
  }
  if (raw.includes("password")) {
    return "Password must be at least 6 characters.";
  }
  return "Something went wrong. Please try again.";
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { name, slug, email, password } = body;

  if (!name || !slug || !email || !password) {
    return NextResponse.json(
      { error: "Please fill in all fields." },
      { status: 400 }
    );
  }

  const supabase = createServiceClient();

  // Check if slug is taken before creating user
  const { data: existing } = await supabase
    .from("companies")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  let finalSlug = slug;
  if (existing) {
    finalSlug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;
  }

  const { data: authData, error: authError } =
    await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

  if (authError) {
    console.error("[signup] Failed to create user:", authError);
    return NextResponse.json(
      { error: friendlyError(authError.message) },
      { status: 400 }
    );
  }

  const { error } = await supabase.from("companies").insert({
    user_id: authData.user.id,
    name,
    slug: finalSlug,
    email,
  });

  if (error) {
    console.error("[signup] Failed to create company:", error);
    await supabase.auth.admin.deleteUser(authData.user.id);
    return NextResponse.json(
      { error: friendlyError(error.message) },
      { status: 400 }
    );
  }

  sendWelcomeEmail({ name, email }).catch(() => {});

  return NextResponse.json({ ok: true });
}
