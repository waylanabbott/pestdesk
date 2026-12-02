import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendVerificationLink } from "@/lib/email-verification";
import { sendWelcomeEmail } from "@/lib/resend";
import { rateLimitAsync, getIp } from "@/lib/rate-limit";
import { validatePassword } from "@/lib/password-validation";
import { parsePlanChoice } from "@/lib/plans";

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

  const { data: company, error } = await supabase
    .from("companies")
    .insert({
      user_id: authData.user.id,
      name,
      slug: finalSlug,
      email,
    })
    .select("id")
    .single();

  if (error) {
    console.error("[signup] Failed to create company:", error);
    await supabase.auth.admin.deleteUser(authData.user.id);
    return NextResponse.json(
      { error: friendlyError(error.message) },
      { status: 400 }
    );
  }

  // Remember the plan picked on the pricing page so Settings > Billing can
  // preselect it. This never touches companies.plan, which only the Stripe
  // webhook sets after payment. Saved separately so signup still works on a
  // database without the signup_plan column (migration 049).
  const signupPlan = parsePlanChoice(body.plan);
  if (signupPlan) {
    const { error: planError } = await supabase
      .from("companies")
      .update({ signup_plan: signupPlan })
      .eq("id", company.id);
    if (planError && !["PGRST204", "42703"].includes(planError.code)) {
      console.error("[signup] Saving the chosen plan failed:", planError);
    }
  }

  try {
    await sendWelcomeEmail({ name, email });
  } catch (err) {
    console.error("[signup] Welcome email failed:", err);
  }

  // Signup still succeeds if this fails; the dashboard banner can resend it.
  const verificationSent = await sendVerificationLink({ id: company.id, name, email });
  if (!verificationSent) console.error("[signup] Verification email failed for company", company.id);

  return NextResponse.json({ ok: true });
}
