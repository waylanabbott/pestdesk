import { AnalyticsClient } from "./analytics-client";
import { getCompanyForDashboard } from "@/lib/admin";
import { getLeadMetrics } from "@/lib/lead-metrics";

export default async function AnalyticsPage() {
  const { supabase, company } = await getCompanyForDashboard();
  const companyId = company.id;

  const metrics = await getLeadMetrics(supabase, companyId, company.timezone);
  const periodLeads = metrics.leads;

  // Average response time over the same leads the other numbers count.
  const responseTimes = await supabase.rpc("get_avg_response_minutes", {
    p_company_id: companyId,
    p_since: periodLeads[0]?.created_at ?? new Date().toISOString(),
  });

  // If the RPC doesn't exist yet, fall back to manual calculation
  let avgResponseMinutes: number | null = null;
  if (responseTimes.data !== null && typeof responseTimes.data === "number") {
    avgResponseMinutes = Math.round(responseTimes.data * 10) / 10;
  } else {
    // Fallback: compute from leads + messages directly
    const leadIds = periodLeads.map((l) => l.id);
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
          periodLeads.map((l) => [l.id, l.created_at])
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

  return (
    <AnalyticsClient
      data={{
        totalLeads: metrics.totalLeads,
        bookedLeads: metrics.bookedLeads,
        conversionRate: metrics.conversionRate,
        avgResponseMinutes,
        leadsByDay: metrics.leadsByDay,
        leadsByChannel: metrics.leadsByChannel,
        leadsByStatus: metrics.leadsByStatus,
        topPestTypes: metrics.topPestTypes,
      }}
    />
  );
}
