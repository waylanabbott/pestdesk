import { Suspense } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  ArrowRight,
  Users,
  CalendarCheck,
  TrendingUp,
  AlertTriangle,
  CreditCard,
  UserCheck,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { getCompanyForDashboard } from "@/lib/admin";
import { RecentLeadsTable } from "@/components/dashboard/RecentLeadsTable";
import { LeadsChart, PipelineChart, WorkStatusChart } from "@/components/dashboard/DashboardCharts";
import { UpgradeToast } from "@/components/dashboard/UpgradeToast";
import { CHART, STAT_LABEL, statValue } from "@/components/dashboard/theme";

export default async function DashboardPage() {
  const { supabase, company } = await getCompanyForDashboard();

  const { count: totalLeads } = await supabase
    .from("leads")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id)
    .not("status", "in", '("unqualified","archived")');

  const { count: bookedCount } = await supabase
    .from("leads")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id)
    .eq("status", "booked");

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const { count: recentCount } = await supabase
    .from("leads")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id)
    .neq("status", "archived")
    .gte("created_at", sevenDaysAgo.toISOString());

  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);
  const { count: priorWeekCount } = await supabase
    .from("leads")
    .select("*", { count: "exact", head: true })
    .eq("company_id", company.id)
    .neq("status", "archived")
    .gte("created_at", fourteenDaysAgo.toISOString())
    .lt("created_at", sevenDaysAgo.toISOString());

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

  // 30-day lead history for chart
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const { data: recentLeadsForChart } = await supabase
    .from("leads")
    .select("created_at")
    .eq("company_id", company.id)
    .neq("status", "archived")
    .gte("created_at", thirtyDaysAgo.toISOString())
    .order("created_at");

  const leadsByDay: { date: string; count: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().split("T")[0];
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const count = (recentLeadsForChart ?? []).filter(
      (l) => l.created_at.split("T")[0] === key
    ).length;
    leadsByDay.push({ date: label, count });
  }

  // Pipeline stage counts
  const stages = ["tracking", "new", "qualified", "quoted", "booked"] as const;
  const stageColors: Record<string, string> = {
    tracking: CHART.muted,
    new: CHART.green,
    qualified: CHART.green,
    quoted: CHART.green,
    booked: CHART.accent,
  };

  const pipelineCounts: { stage: string; count: number; color: string }[] = [];
  for (const stage of stages) {
    const { count } = await supabase
      .from("leads")
      .select("*", { count: "exact", head: true })
      .eq("company_id", company.id)
      .eq("status", stage);
    pipelineCounts.push({
      stage: stage.charAt(0).toUpperCase() + stage.slice(1),
      count: count ?? 0,
      color: stageColors[stage],
    });
  }

  // Work status counts
  const thirtyDaysAgoStr = new Date(Date.now() - 30 * 86400000).toISOString().split("T")[0];

  const [completedResult, scheduledResult, activePlansResult] = await Promise.all([
    supabase
      .from("service_visits")
      .select("*", { count: "exact", head: true })
      .eq("company_id", company.id)
      .eq("status", "completed")
      .gte("completed_at", thirtyDaysAgoStr),
    supabase
      .from("service_visits")
      .select("*", { count: "exact", head: true })
      .eq("company_id", company.id)
      .eq("status", "scheduled")
      .gte("scheduled_date", todayStr),
    supabase
      .from("service_plans")
      .select("id, next_service_date")
      .eq("company_id", company.id)
      .eq("status", "active")
      .lte("next_service_date", todayStr),
  ]);

  const overduePlanIds = (activePlansResult.data ?? []).map((p) => p.id);
  let needsSchedulingCount = overduePlanIds.length;
  if (overduePlanIds.length > 0) {
    const { count: hasVisitCount } = await supabase
      .from("service_visits")
      .select("service_plan_id", { count: "exact", head: true })
      .in("service_plan_id", overduePlanIds)
      .eq("status", "scheduled")
      .gte("scheduled_date", todayStr);
    needsSchedulingCount = overduePlanIds.length - (hasVisitCount ?? 0);
  }

  const workStatusData = [
    { name: "Completed", value: completedResult.count ?? 0, color: CHART.green },
    { name: "Scheduled", value: scheduledResult.count ?? 0, color: CHART.ink },
    { name: "Needs Scheduling", value: needsSchedulingCount, color: CHART.accent },
  ];

  // Expiring cards (within 60 days)
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const twoMonthsLater = new Date(now);
  twoMonthsLater.setMonth(twoMonthsLater.getMonth() + 2);
  const expMonth = twoMonthsLater.getMonth() + 1;
  const expYear = twoMonthsLater.getFullYear();

  const { data: expiringCardsRaw } = await supabase
    .from("customers")
    .select("id, first_name, last_name, card_brand, card_last4, card_exp_month, card_exp_year")
    .eq("company_id", company.id)
    .eq("card_on_file", true)
    .not("card_exp_year", "is", null);

  const expiringCards = (expiringCardsRaw ?? []).filter((c) => {
    const ey = c.card_exp_year as number;
    const em = c.card_exp_month as number;
    if (ey < currentYear) return true;
    if (ey === currentYear && em < currentMonth) return true;
    if (ey < expYear) return true;
    if (ey === expYear && em <= expMonth) return true;
    return false;
  });

  // Past due customers
  const today = new Date().toISOString().split("T")[0];

  const { data: pastDueRaw } = await supabase
    .from("invoices")
    .select("customer_id, total, amount_paid, due_date, customers(id, first_name, last_name)")
    .eq("company_id", company.id)
    .eq("status", "overdue");

  const pastDueMap = new Map<string, { id: string; name: string; totalOwed: number; oldestDue: string; count: number }>();
  for (const inv of pastDueRaw ?? []) {
    const cust = (Array.isArray(inv.customers) ? inv.customers[0] : inv.customers) as { id: string; first_name: string; last_name: string } | null;
    if (!cust) continue;
    const existing = pastDueMap.get(cust.id);
    const owed = (inv.total ?? 0) - (inv.amount_paid ?? 0);
    if (existing) {
      existing.totalOwed += owed;
      existing.count++;
      if (inv.due_date < existing.oldestDue) existing.oldestDue = inv.due_date;
    } else {
      pastDueMap.set(cust.id, {
        id: cust.id,
        name: `${cust.first_name} ${cust.last_name}`,
        totalOwed: owed,
        oldestDue: inv.due_date,
        count: 1,
      });
    }
  }
  const pastDueCustomers = [...pastDueMap.values()]
    .sort((a, b) => b.totalOwed - a.totalOwed)
    .slice(0, 5);
  const totalPastDue = pastDueCustomers.reduce((s, c) => s + c.totalOwed, 0);
  const pastDueCount = pastDueMap.size;

  const { data: recentLeads } = await supabase
    .from("leads")
    .select("*")
    .eq("company_id", company.id)
    .neq("status", "archived")
    .order("created_at", { ascending: false })
    .limit(10);

  const leadIds = (recentLeads ?? []).map((l) => l.id);
  const { data: allMessages } = leadIds.length > 0
    ? await supabase
        .from("messages")
        .select("lead_id, role, content")
        .in("lead_id", leadIds)
        .order("created_at", { ascending: false })
        .limit(100)
    : { data: [] };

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
  const recent = recentCount ?? 0;
  const prior = priorWeekCount ?? 0;
  const impressions = impressionCount ?? 0;
  const conversionRate = total > 0 ? Math.round((booked / total) * 100) : 0;
  const leadsTrend = prior > 0 ? Math.round(((recent - prior) / prior) * 100) : recent > 0 ? 100 : 0;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <Suspense>
        <UpgradeToast />
      </Suspense>

      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </p>
      </div>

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

      {/* Stat cards — 2 rows of 3 */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <Card className="gap-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className={STAT_LABEL}>
              New Leads
            </CardTitle>
            <Users className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className={statValue(recent)}>{recent}</span>
              <span className="text-sm text-muted-foreground">this week</span>
            </div>
            {leadsTrend !== 0 && (
              <div className={`mt-1 flex items-center gap-1 text-xs font-medium ${leadsTrend > 0 ? "text-primary" : "text-destructive"}`}>
                {leadsTrend > 0 ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
                {Math.abs(leadsTrend)}% vs last week
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="gap-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className={STAT_LABEL}>
              Booked
            </CardTitle>
            <CalendarCheck className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className={statValue(booked)}>{booked}</span>
              <span className="text-sm text-muted-foreground">confirmed</span>
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {conversionRate}% conversion rate
            </div>
          </CardContent>
        </Card>

        <Card className="gap-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className={STAT_LABEL}>
              Past Due
            </CardTitle>
            <AlertTriangle className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className={statValue(pastDueCount)}>{pastDueCount}</span>
              <span className="text-sm text-muted-foreground">customers</span>
            </div>
            {totalPastDue > 0 && (
              <div className="mt-1 text-xs font-medium text-destructive">
                ${totalPastDue.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} outstanding
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="gap-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className={STAT_LABEL}>
              Customers
            </CardTitle>
            <UserCheck className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className={statValue(customerCount ?? 0)}>{customerCount ?? 0}</span>
              <span className="text-sm text-muted-foreground">active</span>
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {total} total leads
            </div>
          </CardContent>
        </Card>

        <Card className="gap-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className={STAT_LABEL}>
              Visits This Week
            </CardTitle>
            <TrendingUp className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className={statValue(visitsThisWeek ?? 0)}>{visitsThisWeek ?? 0}</span>
              <span className="text-sm text-muted-foreground">scheduled</span>
            </div>
          </CardContent>
        </Card>

        <Card className="gap-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <CardTitle className={STAT_LABEL}>
              Today
            </CardTitle>
            <Clock className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className={statValue((todayVisits ?? []).length)}>{(todayVisits ?? []).length}</span>
              <span className="text-sm text-muted-foreground">visits today</span>
            </div>
            {(todayVisits ?? []).length > 0 && (
              <div className="mt-1 text-xs text-muted-foreground">
                {(todayVisits ?? []).filter((v: Record<string, unknown>) => v.status === "completed").length} completed
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <LeadsChart data={leadsByDay} />
      <div className="order-1 grid gap-4 lg:order-none lg:grid-cols-2">
        <PipelineChart data={pipelineCounts} />
        <WorkStatusChart data={workStatusData} />
      </div>

      {/* Today's visits — always visible */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Today&apos;s Visits</CardTitle>
            <Link
              href="/schedule"
              className="text-xs font-medium text-primary hover:underline"
            >
              View schedule
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {(todayVisits ?? []).length === 0 ? (
            <div className="flex items-center gap-3 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
              <CalendarCheck className="size-4 shrink-0" />
              No visits scheduled for today
            </div>
          ) : (
            <div className="space-y-2">
              {(todayVisits ?? []).map((v: Record<string, unknown>) => {
                const cust = (Array.isArray(v.customer) ? v.customer[0] : v.customer) as { first_name: string; last_name: string; address_line1: string } | null;
                const svc = (Array.isArray(v.service) ? v.service[0] : v.service) as { name: string } | null;
                const isComplete = (v.status as string) === "completed";
                return (
                  <div
                    key={v.id as string}
                    className={`flex items-center justify-between rounded-lg border p-3 ${isComplete ? "bg-green-50/50 border-green-200" : "bg-background"}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`size-2 rounded-full ${isComplete ? "bg-green-500" : "bg-blue-500"}`} />
                      <div>
                        <p className="text-sm font-medium">
                          {cust ? `${cust.first_name} ${cust.last_name}` : "Unknown"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {cust?.address_line1 ?? ""} {svc ? `· ${svc.name}` : ""} {v.scheduled_time_slot ? `· ${v.scheduled_time_slot}` : ""}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant="secondary"
                      className={`text-[10px] ${isComplete ? "bg-green-100 text-green-800" : "bg-blue-100 text-blue-800"}`}
                    >
                      {v.status as string}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Past due & Expiring cards — side by side */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                Past Due
                {pastDueCount > 0 && (
                  <Badge variant="secondary" className="ml-2 text-[10px] bg-red-100 text-red-800">
                    {pastDueCount}
                  </Badge>
                )}
              </CardTitle>
              <Link
                href="/customers?filter=past_due"
                className="text-xs font-medium text-primary hover:underline"
              >
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {pastDueCustomers.length === 0 ? (
              <div className="flex items-center gap-3 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                <AlertTriangle className="size-4 shrink-0" />
                All clear — no past due accounts
              </div>
            ) : (
              <div className="space-y-2">
                {pastDueCustomers.map((c) => {
                  const daysOverdue = Math.floor(
                    (Date.now() - new Date(c.oldestDue).getTime()) / 86400000
                  );
                  return (
                    <Link
                      key={c.id}
                      href={`/customers/${c.id}`}
                      className="flex items-center justify-between rounded-lg border border-red-100 bg-red-50/50 p-3 transition-colors hover:bg-red-50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="size-2 rounded-full bg-red-500" />
                        <div>
                          <p className="text-sm font-medium">{c.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {c.count} invoice{c.count > 1 ? "s" : ""} · {daysOverdue} day{daysOverdue !== 1 ? "s" : ""} overdue
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-red-600">
                        ${c.totalOwed.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                Expiring Cards
                {expiringCards.length > 0 && (
                  <Badge variant="secondary" className="ml-2 text-[10px] bg-amber-100 text-amber-800">
                    {expiringCards.length}
                  </Badge>
                )}
              </CardTitle>
              <Link
                href="/customers"
                className="text-xs font-medium text-primary hover:underline"
              >
                View customers
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {expiringCards.length === 0 ? (
              <div className="flex items-center gap-3 rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                <CreditCard className="size-4 shrink-0" />
                All cards are current
              </div>
            ) : (
              <div className="space-y-2">
                {expiringCards.slice(0, 5).map((c) => {
                  const isExpired =
                    (c.card_exp_year as number) < currentYear ||
                    ((c.card_exp_year as number) === currentYear &&
                      (c.card_exp_month as number) < currentMonth);
                  return (
                    <Link
                      key={c.id}
                      href={`/customers/${c.id}`}
                      className={`flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-muted/50 ${
                        isExpired
                          ? "border-red-100 bg-red-50/50"
                          : "border-amber-100 bg-amber-50/50"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <CreditCard
                          className={`size-4 ${isExpired ? "text-red-500" : "text-amber-500"}`}
                        />
                        <div>
                          <p className="text-sm font-medium">
                            {c.first_name} {c.last_name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {c.card_brand ?? "Card"} ****{c.card_last4 ?? "????"}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant="secondary"
                        className={`text-[10px] ${
                          isExpired
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {isExpired ? "Expired" : `Exp ${c.card_exp_month}/${c.card_exp_year}`}
                      </Badge>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent leads table */}
      <section className="grid grid-cols-[minmax(0,1fr)] gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-medium">Recent Leads</h2>
          <Link
            href="/leads"
            className="text-xs font-medium text-primary hover:underline"
          >
            View all
          </Link>
        </div>
        <RecentLeadsTable leads={recentLeads ?? []} messagesByLead={messagesByLead} />
      </section>
    </div>
  );
}
