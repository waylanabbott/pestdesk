import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AnalyticsClient } from "./analytics-client";

export default async function AnalyticsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: company } = await supabase
    .from("companies")
    .select("id")
    .eq("user_id", user.id)
    .single();

  if (!company) {
    redirect("/setup");
  }

  const companyId = company.id;

  // Date boundaries
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
  thirtyDaysAgo.setHours(0, 0, 0, 0);

  // --- Parallel queries ---

  const [
    leadsThisMonthRes,
    bookedRes,
    allLeadsForStatusRes,
    leadsLast30Res,
    responseTimes,
  ] = await Promise.all([
    // All leads this month
    supabase
      .from("leads")
      .select("id, channel, status, pest_type, created_at")
      .eq("company_id", companyId)
      .gte("created_at", startOfMonth.toISOString()),

    // Booked leads this month
    supabase
      .from("leads")
      .select("id", { count: "exact", head: true })
      .eq("company_id", companyId)
      .eq("status", "booked")
      .gte("created_at", startOfMonth.toISOString()),

    // All leads by status this month
    supabase
      .from("leads")
      .select("status")
      .eq("company_id", companyId)
      .gte("created_at", startOfMonth.toISOString()),

    // Leads in last 30 days for daily chart
    supabase
      .from("leads")
      .select("created_at")
      .eq("company_id", companyId)
      .gte("created_at", thirtyDaysAgo.toISOString())
      .order("created_at", { ascending: true }),

    // Average response time: get first assistant message per lead this month
    // We fetch leads created this month, then their earliest assistant message
    supabase.rpc("get_avg_response_minutes", { p_company_id: companyId, p_since: startOfMonth.toISOString() }),
  ]);

  const leadsThisMonth = leadsThisMonthRes.data ?? [];
  const totalLeads = leadsThisMonth.length;
  const bookedLeads = bookedRes.count ?? 0;
  const conversionRate =
    totalLeads > 0 ? Math.round((bookedLeads / totalLeads) * 100) : 0;

  // If the RPC doesn't exist yet, fall back to manual calculation
  let avgResponseMinutes: number | null = null;
  if (responseTimes.data !== null && typeof responseTimes.data === "number") {
    avgResponseMinutes = Math.round(responseTimes.data * 10) / 10;
  } else {
    // Fallback: compute from leads + messages directly
    const leadIds = leadsThisMonth.map((l) => l.id);
    if (leadIds.length > 0) {
      const { data: firstMessages } = await supabase
        .from("messages")
        .select("lead_id, created_at")
        .eq("company_id", companyId)
        .eq("role", "assistant")
        .in("lead_id", leadIds)
        .order("created_at", { ascending: true });

      if (firstMessages && firstMessages.length > 0) {
        // Group by lead_id, take earliest per lead
        const earliestByLead = new Map<string, string>();
        for (const msg of firstMessages) {
          if (!earliestByLead.has(msg.lead_id)) {
            earliestByLead.set(msg.lead_id, msg.created_at);
          }
        }

        const leadCreatedMap = new Map(
          leadsThisMonth.map((l) => [l.id, l.created_at])
        );

        let totalMinutes = 0;
        let count = 0;
        for (const [leadId, msgTime] of earliestByLead) {
          const leadTime = leadCreatedMap.get(leadId);
          if (leadTime) {
            const diff =
              (new Date(msgTime).getTime() - new Date(leadTime).getTime()) /
              60000;
            if (diff >= 0) {
              totalMinutes += diff;
              count++;
            }
          }
        }

        avgResponseMinutes =
          count > 0 ? Math.round((totalMinutes / count) * 10) / 10 : null;
      }
    }
  }

  // --- Leads by channel ---
  const channelCounts = new Map<string, number>();
  for (const lead of leadsThisMonth) {
    channelCounts.set(lead.channel, (channelCounts.get(lead.channel) ?? 0) + 1);
  }
  const leadsByChannel = Array.from(channelCounts.entries())
    .map(([channel, count]) => ({ channel, count }))
    .sort((a, b) => b.count - a.count);

  // --- Leads by status ---
  const statusLeads = allLeadsForStatusRes.data ?? [];
  const statusCounts = new Map<string, number>();
  for (const lead of statusLeads) {
    statusCounts.set(lead.status, (statusCounts.get(lead.status) ?? 0) + 1);
  }
  const statusOrder = [
    "new",
    "qualified",
    "quoted",
    "booked",
    "handed_off",
    "lost",
  ];
  const leadsByStatus = statusOrder
    .filter((s) => statusCounts.has(s))
    .map((status) => ({ status, count: statusCounts.get(status)! }));

  // --- Top pest types ---
  const pestCounts = new Map<string, number>();
  for (const lead of leadsThisMonth) {
    const pt = lead.pest_type;
    if (pt) {
      pestCounts.set(pt, (pestCounts.get(pt) ?? 0) + 1);
    }
  }
  const topPestTypes = Array.from(pestCounts.entries())
    .map(([pest_type, count]) => ({ pest_type, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // --- Leads by day (last 30 days) ---
  const dailyCounts = new Map<string, number>();
  // Pre-fill all 30 days
  for (let i = 0; i < 30; i++) {
    const d = new Date(thirtyDaysAgo);
    d.setDate(d.getDate() + i);
    const key = d.toISOString().split("T")[0];
    dailyCounts.set(key, 0);
  }
  for (const lead of leadsLast30Res.data ?? []) {
    const day = lead.created_at.split("T")[0];
    dailyCounts.set(day, (dailyCounts.get(day) ?? 0) + 1);
  }
  const leadsByDay = Array.from(dailyCounts.entries())
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <AnalyticsClient
      data={{
        totalLeads,
        bookedLeads,
        conversionRate,
        avgResponseMinutes,
        leadsByDay,
        leadsByChannel,
        leadsByStatus,
        topPestTypes,
      }}
    />
  );
}
