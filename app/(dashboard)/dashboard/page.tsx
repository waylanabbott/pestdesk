import { Suspense } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ArrowRight, Users, CalendarCheck, FileText, TrendingUp, Eye } from "lucide-react";
import { getCompanyForDashboard } from "@/lib/admin";
import { RecentLeadsTable } from "@/components/dashboard/RecentLeadsTable";
import { UpgradeToast } from "@/components/dashboard/UpgradeToast";

export default async function DashboardPage() {
  const { supabase, company } = await getCompanyForDashboard();

  // Load lead stats (exclude tracking and unqualified from total)
  const { count: totalLeads } = await supabase
    .from("leads")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id)
    .not("status", "in", '("unqualified","tracking")');

  const { count: bookedCount } = await supabase
    .from("leads")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id)
    .eq("status", "booked");

  const { count: quotedCount } = await supabase
    .from("leads")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id)
    .eq("status", "quoted");

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const { count: recentCount } = await supabase
    .from("leads")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id)
    .neq("status", "tracking")
    .gte("created_at", sevenDaysAgo.toISOString());

  const { count: impressionCount } = await supabase
    .from("widget_impressions")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id)
    .gte("created_at", sevenDaysAgo.toISOString());

  const { data: recentLeads } = await supabase
    .from("leads")
    .select("*")
    .eq("company_id", company.id)
    .neq("status", "tracking")
    .order("created_at", { ascending: false })
    .limit(10);

  // Load last few messages per lead for the expanded preview
  const leadIds = (recentLeads ?? []).map((l) => l.id);
  const { data: allMessages } = leadIds.length > 0
    ? await supabase
        .from("messages")
        .select("lead_id, role, content")
        .in("lead_id", leadIds)
        .order("created_at", { ascending: false })
        .limit(100)
    : { data: [] };

  // Group last 4 messages per lead (reversed to chronological)
  const messagesByLead: Record<string, Array<{ role: string; content: string }>> = {};
  for (const msg of allMessages ?? []) {
    if (!messagesByLead[msg.lead_id]) messagesByLead[msg.lead_id] = [];
    if (messagesByLead[msg.lead_id].length < 4) {
      messagesByLead[msg.lead_id].push({ role: msg.role, content: msg.content });
    }
  }
  for (const id of Object.keys(messagesByLead)) {
    messagesByLead[id].reverse();
  }

  const total = totalLeads ?? 0;
  const booked = bookedCount ?? 0;
  const quoted = quotedCount ?? 0;
  const recent = recentCount ?? 0;
  const impressions = impressionCount ?? 0;
  const conversionRate = total > 0 ? Math.round((booked / total) * 100) : 0;

  return (
    <div className="space-y-6">
      <Suspense>
        <UpgradeToast />
      </Suspense>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Overview of your pest control leads
        </p>
      </div>

      {/* Onboarding banner */}
      {!company.onboarding_complete && (
        <Link
          href="/setup"
          className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm transition-colors hover:bg-primary/10"
        >
          <span>
            <strong>Finish setting up your account</strong> to start receiving
            leads.
          </span>
          <ArrowRight className="size-4 text-primary" />
        </Link>
      )}

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Widget Opens
            </CardTitle>
            <Eye className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{impressions}</div>
            <p className="text-xs text-muted-foreground">
              Last 7 days
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Leads
            </CardTitle>
            <Users className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{total}</div>
            <p className="text-xs text-muted-foreground">
              {recent} in last 7 days
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Booked
            </CardTitle>
            <CalendarCheck className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{booked}</div>
            <p className="text-xs text-muted-foreground">
              Confirmed appointments
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Quoted
            </CardTitle>
            <FileText className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{quoted}</div>
            <p className="text-xs text-muted-foreground">
              Awaiting customer response
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Conversion Rate
            </CardTitle>
            <TrendingUp className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{conversionRate}%</div>
            <p className="text-xs text-muted-foreground">
              Leads to booked ratio
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recent leads table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Leads</CardTitle>
        </CardHeader>
        <CardContent>
          <RecentLeadsTable leads={recentLeads ?? []} messagesByLead={messagesByLead} />
        </CardContent>
      </Card>
    </div>
  );
}
