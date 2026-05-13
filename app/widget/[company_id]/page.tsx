import { createServiceClient } from "@/lib/supabase/server";
import { ChatWidget } from "@/components/chat/ChatWidget";

export default async function WidgetPage({
  params,
  searchParams,
}: {
  params: Promise<{ company_id: string }>;
  searchParams: Promise<{ color?: string }>;
}) {
  const { company_id } = await params;
  const { color: brandColor } = await searchParams;

  const supabase = createServiceClient();
  const { data: company, error } = await supabase
    .from("companies")
    .select("id, name, phone, plan, created_at, ai_name, ai_greeting, ai_avatar_url")
    .eq("id", company_id)
    .single();

  if (error || !company) {
    return (
      <div className="flex h-screen items-center justify-center bg-background p-4">
        <p className="text-sm text-muted-foreground">
          Company not found. Please check the widget configuration.
        </p>
      </div>
    );
  }

  // Check trial / subscription
  const daysSinceCreation =
    (Date.now() - new Date(company.created_at).getTime()) / (1000 * 60 * 60 * 24);

  if (!company.plan && daysSinceCreation > 14) {
    return (
      <div className="flex h-screen items-center justify-center bg-background p-6">
        <div className="text-center space-y-3">
          <p className="text-sm text-muted-foreground">
            This business is setting up their booking assistant.
          </p>
          {company.phone && (
            <p className="text-sm">
              Please call them directly at{" "}
              <a href={`tel:${company.phone}`} className="font-medium text-primary underline">
                {company.phone}
              </a>
            </p>
          )}
        </div>
      </div>
    );
  }

  const aiName = company.ai_name || "Alex";
  const greeting = (company.ai_greeting || `Hi, this is ${aiName} with ${company.name}! How can I help you today?`)
    .replace(/\{ai_name\}/g, aiName)
    .replace(/\{company_name\}/g, company.name);

  return (
    <div className="h-screen w-full">
      <ChatWidget
        companyId={company.id}
        companyName={company.name}
        aiName={aiName}
        aiGreeting={greeting}
        aiAvatarUrl={company.ai_avatar_url}
        brandColor={brandColor}
      />
    </div>
  );
}
