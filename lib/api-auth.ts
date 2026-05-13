import { createClient } from "@/lib/supabase/server";
import { getImpersonatedCompanyId, isAdminEmail } from "@/lib/admin";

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

  if (isAdminEmail(user.email)) {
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
