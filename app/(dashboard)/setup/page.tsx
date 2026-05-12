import { redirect } from "next/navigation";
import Link from "next/link";
import { getCompanyForDashboard } from "@/lib/admin";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Bot,
  Wrench,
  Calendar,
  Code,
  ChevronRight,
  Check,
  AlertCircle,
  Globe,
  Building2,
} from "lucide-react";

export default async function SetupPage() {
  const { supabase, company } = await getCompanyForDashboard();

  const { count: servicesCount } = await supabase
    .from("services")
    .select("id", { count: "exact", head: true })
    .eq("company_id", company.id);

  const hasServices = (servicesCount ?? 0) > 0;
  const hasPersona = !!company.ai_name;
  const hasCalendar = !!company.google_calendar_token;

  const hasImported = !!company.website_url || !!company.gbp_token;
  const hasProfile = !!company.phone || !!company.address_city;

  if (!company.onboarding_complete) {
    if (!hasProfile) redirect("/setup/profile");
    if (!hasImported) redirect("/setup/import");
    if (!hasPersona) redirect("/setup/persona");
    if (!hasServices) redirect("/setup/services");
    if (!hasCalendar) redirect("/setup/calendar");
    redirect("/setup/widget");
  }

  redirect("/settings");

  const sections = [
    {
      href: "/setup/profile",
      icon: Building2,
      title: "Business Profile",
      description: hasProfile
        ? `${company.phone ?? "No phone"} · ${company.address_city ?? ""} ${company.address_state ?? ""}`.trim()
        : "Phone, address, timezone, and tax rate",
      done: hasProfile,
    },
    {
      href: "/setup/import",
      icon: Globe,
      title: "Import Business",
      description: hasImported
        ? "Business info imported"
        : "Auto-import from Google or your website",
      done: hasImported,
    },
    {
      href: "/setup/persona",
      icon: Bot,
      title: "AI Persona",
      description: `${company.ai_name ?? "Not set"} — greeting, sign-off, handoff mode`,
      done: hasPersona,
    },
    {
      href: "/setup/services",
      icon: Wrench,
      title: "Services & Pricing",
      description: `${servicesCount ?? 0} service${(servicesCount ?? 0) === 1 ? "" : "s"} configured`,
      done: hasServices,
    },
    {
      href: "/setup/calendar",
      icon: Calendar,
      title: "Calendar",
      description: hasCalendar ? "Google Calendar connected" : "Not connected",
      done: hasCalendar,
    },
    {
      href: "/setup/widget",
      icon: Code,
      title: "Widget Code",
      description: "Embed snippet for your website",
      done: true,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Setup</h1>
        <p className="text-sm text-muted-foreground">
          Edit your AI persona, services, calendar, and widget settings.
        </p>
      </div>

      <div className="grid gap-3">
        {sections.map((section) => (
          <Link key={section.href} href={section.href}>
            <Card className="transition-colors hover:bg-muted/50">
              <CardContent className="flex items-center gap-4 py-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                  <section.icon className="size-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium">{section.title}</p>
                    {section.done ? (
                      <Badge variant="secondary" className="gap-1 text-xs">
                        <Check className="size-3" />
                        Done
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="gap-1 text-xs text-amber-600 border-amber-300">
                        <AlertCircle className="size-3" />
                        Needs setup
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground truncate">
                    {section.description}
                  </p>
                </div>
                <ChevronRight className="size-5 text-muted-foreground shrink-0" />
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
