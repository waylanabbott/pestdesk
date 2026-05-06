import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LeadDetail } from "@/components/leads/LeadDetail";

export default async function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Load lead
  const { data: lead, error: leadError } = await supabase
    .from("leads")
    .select("*")
    .eq("id", id)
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

  // Verify ownership
  const { data: profile } = await supabase
    .from("profiles")
    .select("company_id")
    .eq("id", user.id)
    .single();

  if (profile?.company_id !== lead.company_id) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20">
        <p className="text-muted-foreground">Access denied.</p>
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

  return (
    <div className="flex flex-col gap-4">
      <Link href="/leads">
        <Button variant="ghost" size="sm">
          <ArrowLeft className="size-4" />
          Back to Leads
        </Button>
      </Link>

      <LeadDetail
        lead={lead}
        messages={messages ?? []}
        appointments={appointments ?? []}
      />
    </div>
  );
}
