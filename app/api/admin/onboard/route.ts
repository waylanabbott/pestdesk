import { NextRequest, NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { isAdminEmail } from "@/lib/admin";
import { validatePassword } from "@/lib/password-validation";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json();
  const { name, email, phone, timezone, website_url, password } = body;

  if (!name || !email || !password) {
    return NextResponse.json(
      { error: "Name, email, and password are required" },
      { status: 400 }
    );
  }

  const pwCheck = validatePassword(password);
  if (!pwCheck.valid) {
    return NextResponse.json({ error: pwCheck.error }, { status: 400 });
  }

  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const admin = createServiceClient();

  const { data: existing } = await admin
    .from("companies")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  const finalSlug = existing
    ? `${slug}-${Math.random().toString(36).slice(2, 6)}`
    : slug;

  const { data: authData, error: authError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

  if (authError) {
    console.error("[admin/onboard] Failed to create user:", authError);
    const msg = authError.message.includes("already")
      ? "An account with that email already exists."
      : "Failed to create user";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const { data: company, error: companyError } = await admin
    .from("companies")
    .insert({
      user_id: authData.user.id,
      name,
      slug: finalSlug,
      email,
      phone: phone || null,
      timezone: timezone || "America/Los_Angeles",
      website_url: website_url || null,
    })
    .select("id, name")
    .single();

  if (companyError) {
    console.error("[admin/onboard] Failed to create company:", companyError);
    await admin.auth.admin.deleteUser(authData.user.id);
    return NextResponse.json({ error: "Failed to create company" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, company });
}
