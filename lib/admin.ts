import { cookies } from "next/headers";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

const ADMIN_EMAILS = ["waylan@getdavid.ai", "waylan.abbott@gmail.com"];

export const IMPERSONATE_COOKIE = "pestdesk_admin_company";

export function isAdminEmail(email: string | undefined): boolean {
  return !!email && ADMIN_EMAILS.includes(email);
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
  return cookieStore.get(IMPERSONATE_COOKIE)?.value ?? null;
}

export async function getCompanyForDashboard() {
  const { supabase, user } = await getAuthenticatedUser();
  const admin = isAdminEmail(user.email);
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
