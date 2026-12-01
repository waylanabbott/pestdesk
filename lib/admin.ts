import { cookies } from "next/headers";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { createHmac, timingSafeEqual } from "crypto";

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "waylan@getdavid.ai,waylan.abbott@gmail.com,jakob@getdavid.ai")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const IMPERSONATE_COOKIE = "pestdesk_admin_company";

let _cookieSecret: string | null = null;
function getCookieSecret(): string {
  if (_cookieSecret) return _cookieSecret;
  const s = process.env.ADMIN_COOKIE_SECRET;
  if (!s) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("ADMIN_COOKIE_SECRET must be set in production");
    }
    return "dev-only-admin-fallback";
  }
  _cookieSecret = s;
  return s;
}

function signCookie(value: string): string {
  const sig = createHmac("sha256", getCookieSecret()).update(value).digest("hex").slice(0, 32);
  return `${value}.${sig}`;
}

function verifyCookie(signed: string): string | null {
  const dot = signed.lastIndexOf(".");
  if (dot === -1) return null;
  const value = signed.slice(0, dot);
  const sig = signed.slice(dot + 1);
  const expected = createHmac("sha256", getCookieSecret()).update(value).digest("hex").slice(0, 32);
  try {
    const sigBuf = Buffer.from(sig, "hex");
    const expectedBuf = Buffer.from(expected, "hex");
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!timingSafeEqual(sigBuf, expectedBuf)) return null;
  } catch {
    return null;
  }
  return value;
}

export { signCookie };

// Signup confirms any email without verification, so the email alone is not
// proof. app_metadata can only be set with the service role (migration 052).
export function isAdminUser(
  user: { email?: string; app_metadata?: Record<string, unknown> } | null | undefined
): boolean {
  const email = user?.email?.toLowerCase();
  return !!email && ADMIN_EMAILS.includes(email) && user?.app_metadata?.admin === true;
}

export async function getAuthenticatedUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

export async function getImpersonatedCompanyId(): Promise<string | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(IMPERSONATE_COOKIE)?.value ?? null;
  if (!raw) return null;
  return verifyCookie(raw);
}

export async function getCompanyForDashboard() {
  const { supabase, user } = await getAuthenticatedUser();
  const admin = isAdminUser(user);
  const impersonatingId = admin ? await getImpersonatedCompanyId() : null;

  if (impersonatingId) {
    const serviceClient = createServiceClient();
    const { data: company } = await serviceClient
      .from("companies")
      .select("*")
      .eq("id", impersonatingId)
      .single();

    if (!company) redirect("/admin");
    return { supabase: serviceClient, user, company, admin, impersonating: true };
  }

  const { data: company } = await supabase
    .from("companies")
    .select("*")
    .eq("user_id", user.id)
    .single();

  if (!company) {
    if (admin) redirect("/admin");
    redirect("/setup");
  }
  return { supabase, user, company, admin, impersonating: false };
}
