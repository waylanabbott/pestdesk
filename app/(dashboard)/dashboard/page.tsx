import { Suspense } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Users, CalendarCheck, FileText, TrendingUp, Eye, UserCheck, DollarSign, CheckCircle2 } from "lucide-react";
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

  const { count: customerCount } = await supabase
    .from("customers")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id)
    .eq("status", "active");

  const todayStr = new Date().toISOString().split("T")[0];
  const { data: todayVisits } = await supabase
    .from("service_visits")
    .select("id, scheduled_date, scheduled_time_slot, status, assigned_tech, customer:customers(first_name, last_name, address_line1), service:services(name)")
    .eq("company_id", company.id)
    .eq("scheduled_date", todayStr)
    .order("scheduled_time_slot");

  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);

  const { count: visitsThisWeek } = await supabase
    .from("service_visits")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id)
    .gte("scheduled_date", weekStart.toISOString().split("T")[0])
    .lte("scheduled_date", weekEnd.toISOString().split("T")[0]);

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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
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

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Customers
            </CardTitle>
            <UserCheck className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{customerCount ?? 0}</div>
            <p className="text-xs text-muted-foreground">
              Active accounts
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Visits This Week
            </CardTitle>
            <CalendarCheck className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{visitsThisWeek ?? 0}</div>
            <p className="text-xs text-muted-foreground">
              Scheduled + completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Today
            </CardTitle>
            <CheckCircle2 className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{(todayVisits ?? []).length}</div>
            <p className="text-xs text-muted-foreground">
              Visits scheduled today
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Today's visits */}
      {(todayVisits ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Today&apos;s Visits</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {(todayVisits ?? []).map((v: Record<string, unknown>) => {
                const cust = (Array.isArray(v.customer) ? v.customer[0] : v.customer) as { first_name: string; last_name: string; address_line1: string } | null;
                const svc = (Array.isArray(v.service) ? v.service[0] : v.service) as { name: string } | null;
                return (
                  <div key={v.id as string} className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <p className="text-sm font-medium">
                        {cust ? `${cust.first_name} ${cust.last_name}` : "Unknown"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {cust?.address_line1 ?? ""} {svc ? `· ${svc.name}` : ""} {v.scheduled_time_slot ? `· ${v.scheduled_time_slot}` : ""}
                      </p>
                    </div>
                    <Badge variant="secondary" className={`text-[10px] ${(v.status as string) === "completed" ? "bg-green-100 text-green-800" : "bg-blue-100 text-blue-800"}`}>
                      {v.status as string}
                    </Badge>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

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
