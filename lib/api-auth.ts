import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getImpersonatedCompanyId, isAdminUser } from "@/lib/admin";

export async function getAuthedCompanyId(): Promise<{
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  companyId: string;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  if (isAdminUser(user)) {
    const impersonatedId = await getImpersonatedCompanyId();
    if (impersonatedId) {
      return { supabase, userId: user.id, companyId: impersonatedId };
    }
  }

  const { data } = await supabase
    .from("companies")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!data) return null;
  return { supabase, userId: user.id, companyId: data.id };
}

type CompanyOwnedTable = "customers" | "service_plans" | "services" | "service_visits" | "leads" | "products";

// Routes on the service client bypass RLS, so an id taken from the request
// must be checked against the caller's company before it is stored or used.
export async function belongsToCompany(
  db: ReturnType<typeof createServiceClient>,
  table: CompanyOwnedTable,
  id: string,
  companyId: string
): Promise<boolean> {
  const { data, error } = await db
    .from(table)
    .select("id")
    .eq("id", id)
    .eq("company_id", companyId)
    .maybeSingle();
  if (error) {
    console.error(`[belongsToCompany] ${table} lookup failed:`, error);
    return false;
  }
  return !!data;
}
