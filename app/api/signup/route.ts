import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendWelcomeEmail } from "@/lib/resend";
import { rateLimitAsync, getIp } from "@/lib/rate-limit";
import { validatePassword } from "@/lib/password-validation";

function friendlyError(raw: string): string {
  if (raw.includes("companies_slug_key")) {
    return "A company with that name already exists. Try a different name.";
  }
  if (raw.includes("users_email_key") || raw.includes("already been registered") || raw.includes("already exists")) {
    return "An account with that email already exists. Try signing in instead.";
  }
  if (raw.includes("password")) {
    return "Password does not meet requirements.";
  }
  return "Something went wrong. Please try again.";
}

export async function POST(request: NextRequest) {
  const { limited } = await rateLimitAsync("signup", getIp(request), 5, 60 * 60 * 1000);
  if (limited) {
    return NextResponse.json(
      { error: "Too many signup attempts. Please try again later." },
      { status: 429 }
    );
  }

  const body = await request.json();
  const { name, slug, email, password } = body;

  if (!name || !slug || !email || !password) {
    return NextResponse.json(
      { error: "Please fill in all fields." },
      { status: 400 }
    );
  }

  const pwCheck = validatePassword(password);
  if (!pwCheck.valid) {
    return NextResponse.json({ error: pwCheck.error }, { status: 400 });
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

  try {
    await sendWelcomeEmail({ name, email });
  } catch (err) {
    console.error("[signup] Welcome email failed:", err);
  }

  return NextResponse.json({ ok: true });
}
