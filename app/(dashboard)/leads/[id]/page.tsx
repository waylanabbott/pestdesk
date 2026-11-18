import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LeadDetail, type BookedVisit } from "@/components/leads/LeadDetail";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const { supabase, company } = await getCompanyForDashboard();

  // Load lead (scoped to company)
  const { data: lead, error: leadError } = await supabase
    .from("leads")
    .select("*")
    .eq("id", id)
    .eq("company_id", company.id)
    .single();

  if (leadError || !lead) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20">
        <p className="text-muted-foreground">Lead not found.</p>
        <Link href="/leads">
          <Button variant="outline" size="sm">
            <ArrowLeft className="size-4" />
            Back to Leads
          </Button>
        </Link>
      </div>
    );
  }

  // Load messages
  const { data: messages } = await supabase
    .from("messages")
    .select("*")
    .eq("lead_id", id)
    .order("created_at", { ascending: true });

  // Load appointments for this lead (service history)
  const { data: appointments } = await supabase
    .from("appointments")
    .select("id, scheduled_at, duration_minutes, status, is_recurring, recurring_interval, auto_scheduled, service_id, address")
    .eq("lead_id", id)
    .order("scheduled_at", { ascending: true });

  // The visit Convert & Schedule made for this lead, as it stands now, so the
  // Booked card follows a reschedule or a cancel. Convert stamps booked_at and
  // then creates the visit, so it is the customer's first visit created from
  // that moment on (a minute of slack covers clock differences).
  let bookedVisit: BookedVisit | null = null;
  if (lead.booking_date && lead.booked_at) {
    const { data: customer } = await supabase
      .from("customers")
      .select("id")
      .eq("company_id", company.id)
      .eq("lead_id", id)
      .maybeSingle();
    if (customer) {
      const convertedAt = new Date(new Date(lead.booked_at).getTime() - 60_000).toISOString();
      const { data: visits, error: visitError } = await supabase
        .from("service_visits")
        .select("scheduled_date, scheduled_time_slot, status")
        .eq("customer_id", customer.id)
        .gte("created_at", convertedAt)
        .order("created_at", { ascending: true })
        .limit(1);
      // Without the visit the card falls back to the date saved on the lead.
      if (visitError) console.error("[lead] Loading the booked visit failed:", visitError);
      bookedVisit = visits?.[0] ?? null;
    }
  }

  return (
    <LeadDetail
      lead={lead}
      bookedVisit={bookedVisit}
      messages={messages ?? []}
      appointments={appointments ?? []}
    />
  );
}
