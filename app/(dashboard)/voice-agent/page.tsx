import { VoiceAgentConfig } from "./voice-agent-config";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function VoiceAgentPage() {
  const { company, admin } = await getCompanyForDashboard();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Voice Agent</h1>
        <p className="text-sm text-muted-foreground">
          AI-powered phone receptionist that answers calls, qualifies leads, and books appointments.
        </p>
      </div>

      <VoiceAgentConfig
        companyId={company.id}
        companyName={company.name}
        initialPhone={company.phone ?? ""}
        initialTwilioNumber={company.twilio_phone_number ?? ""}
        isAdmin={admin}
      />
    </div>
  );
}
