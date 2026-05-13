import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { isAdminEmail, getImpersonatedCompanyId } from "@/lib/admin";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AdminCompanyList } from "./company-list";
import { OnboardDialog } from "./onboard-dialog";

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    redirect("/dashboard");
  }

  const admin = createServiceClient();

  const { data: companies } = await admin
    .from("companies")
    .select("id, name, email, plan, onboarding_complete, created_at, logo_url")
    .order("created_at", { ascending: false });

  const impersonatingId = await getImpersonatedCompanyId();

  const companiesWithStats = await Promise.all(
    (companies ?? []).map(async (company) => {
      const { count } = await admin
        .from("leads")
        .select("*", { count: "exact", head: true })
        .eq("company_id", company.id);
      return { ...company, leadCount: count ?? 0 };
    })
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
          <p className="text-sm text-muted-foreground">
            Manage all PestDesk companies
          </p>
        </div>
        <OnboardDialog />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Companies
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{companies?.length ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Onboarded
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {companies?.filter((c) => c.onboarding_complete).length ?? 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Leads
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {companiesWithStats.reduce((sum, c) => sum + c.leadCount, 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Companies</CardTitle>
        </CardHeader>
        <CardContent>
          <AdminCompanyList
            companies={companiesWithStats}
            currentImpersonation={impersonatingId}
          />
        </CardContent>
      </Card>
    </div>
  );
}
