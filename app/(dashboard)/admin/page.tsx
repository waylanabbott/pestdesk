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
    // A single minmax(0, 1fr) track keeps wide children from stretching the page.
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">Admin</h1>
          <p className="text-sm text-muted-foreground">
            Manage all PestDesk companies
          </p>
        </div>
        <OnboardDialog />
      </div>

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Companies
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{companies?.length ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Onboarded
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">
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
            <div className="text-2xl font-bold tabular-nums">
              {companiesWithStats.reduce((sum, c) => sum + c.leadCount, 0)}
            </div>
          </CardContent>
        </Card>
      </div>

      <section className="grid grid-cols-[minmax(0,1fr)] gap-3">
        <h2 className="text-base font-medium">Companies</h2>
        <AdminCompanyList
          companies={companiesWithStats}
          currentImpersonation={impersonatingId}
        />
      </section>
    </div>
  );
}
