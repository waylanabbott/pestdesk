import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isAdminEmail, IMPERSONATE_COOKIE, signCookie } from "@/lib/admin";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const { companyId } = await request.json();

  const response = NextResponse.json({ ok: true });

  if (companyId) {
    response.cookies.set(IMPERSONATE_COOKIE, signCookie(companyId), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
  } else {
    response.cookies.delete(IMPERSONATE_COOKIE);
  }

  return response;
}
