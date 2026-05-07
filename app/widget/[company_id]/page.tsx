import { createServiceClient } from "@/lib/supabase/server";
import { ChatWidget } from "@/components/chat/ChatWidget";

export default async function WidgetPage({
  params,
}: {
  params: Promise<{ company_id: string }>;
}) {
  const { company_id } = await params;

  const supabase = createServiceClient();
  const { data: company, error } = await supabase
    .from("companies")
    .select("id, name, ai_name, ai_greeting, ai_avatar_url")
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
      />
    </div>
  );
}
