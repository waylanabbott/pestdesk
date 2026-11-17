import Link from "next/link";
import {
  Building2,
  Bot,
  Wrench,
  ShieldCheck,
  CreditCard,
  Receipt,
} from "lucide-react";
import { getCompanyForDashboard } from "@/lib/admin";

import { CollapsibleSection } from "./collapsible-section";
import { CompanyProfileSection } from "./company-profile-section";
import { WebsiteImportSection } from "./website-import-section";
import { ServiceAreaSection } from "./service-area-section";
import { RouteZonesSection } from "./route-zones-section";
import { PersonaSection } from "./persona-section";
import { ServicePitchSection } from "./service-pitch-section";
import { CompanyContextSection } from "./company-context-section";
import { ServicesSection } from "./services-section";
import { CalendarSection } from "./calendar-section";
import { WidgetSection } from "./widget-section";
import { ProductsSection } from "./products-section";
import { TechLicensesSection } from "./tech-licenses-section";
import { StripeConnectSection } from "./stripe-connect-section";
import { LateFeeSection } from "./late-fee-section";
import { FieldRoutesSection } from "./fieldroutes-section";
import { BillingSection } from "./billing-section";
import { DeleteAccountSection } from "./delete-account-section";
import { ReminderTextsSection } from "./reminder-texts-section";
import { VoiceAgentConfig } from "./voice-agent-section";

const SECTIONS = [
  { id: "business", label: "Business" },
  { id: "ai-widget", label: "AI & Widget" },
  { id: "services-team", label: "Services & Team" },
  { id: "products-compliance", label: "Products & Compliance" },
  { id: "integrations-payments", label: "Integrations & Payments" },
  { id: "billing-account", label: "Billing & Account" },
  { id: "danger-zone", label: "Danger zone" },
];

const SECTION = "scroll-mt-4";

export default async function SettingsPage() {
  const { supabase, company, admin } = await getCompanyForDashboard();

  const [{ data: services }, { data: technicians }] = await Promise.all([
    supabase
      .from("services")
      .select("*")
      .eq("company_id", company.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("technicians")
      .select("*")
      .eq("company_id", company.id)
      .eq("active", true)
      .order("name"),
  ]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-x-8">
      <h1 className="text-2xl font-semibold tracking-tight lg:col-span-2">Settings</h1>

      <nav
        aria-label="Settings sections"
        className="-mx-4 flex gap-1 overflow-x-auto px-4 lg:sticky lg:top-6 lg:mx-0 lg:flex-col lg:self-start lg:overflow-visible lg:px-0"
      >
        {SECTIONS.map((section) => (
          <a
            key={section.id}
            href={`#${section.id}`}
            className={`flex shrink-0 items-center rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap hover:bg-muted pointer-coarse:min-h-11 ${
              section.id === "danger-zone"
                ? "text-destructive"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {section.label}
          </a>
        ))}
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3">

        <section id="business" className={SECTION}>
          <CollapsibleSection
            title="Business"
            description="Company profile, website import, and service area"
            icon={<Building2 className="size-4.5 text-primary" />}
            defaultOpen
          >
            <CompanyProfileSection
              companyId={company.id}
              initialValues={{
                name: company.name ?? "",
                email: company.email ?? "",
                phone: company.phone ?? "",
                address_line1: company.address_line1 ?? "",
                address_city: company.address_city ?? "",
                address_state: company.address_state ?? "",
                address_zip: company.address_zip ?? "",
                timezone: company.timezone ?? "America/Los_Angeles",
                default_tax_rate: company.default_tax_rate ? String(company.default_tax_rate) : "",
                plan: company.plan?.replace("_", " ") ?? "starter",
              }}
            />

            <WebsiteImportSection
              companyId={company.id}
              hasGBP={!!company.gbp_token}
              hasWebsite={!!company.website_url}
              websiteUrl={company.website_url ?? null}
            />

            <ServiceAreaSection
              companyId={company.id}
              initialArea={company.service_area ?? null}
            />

            <RouteZonesSection />
          </CollapsibleSection>
        </section>

        <section id="ai-widget" className={SECTION}>
          <CollapsibleSection
            title="AI & Widget"
            description="AI persona, chat behavior, service pitch, and embed code"
            icon={<Bot className="size-4.5 text-primary" />}
          >
            <PersonaSection
              companyId={company.id}
              companyName={company.name ?? ""}
              initialValues={{
                ai_name: company.ai_name ?? "Alex",
                ai_greeting:
                  company.ai_greeting ??
                  `Hi, this is Alex with ${company.name}! How can I help you today?`,
                ai_sign_off:
                  company.ai_sign_off ??
                  "Is there anything else I can help you with?",
                handoff_mode: company.handoff_mode ?? "rep",
                ai_avatar_url: company.ai_avatar_url ?? "",
              }}
            />

            <ServicePitchSection
              companyId={company.id}
              initialPitch={company.service_pitch ?? null}
            />

            <CompanyContextSection
              companyId={company.id}
              initialContext={company.company_context ?? null}
            />

            <WidgetSection companyId={company.id} isAdmin={admin} />

            <VoiceAgentConfig
              companyId={company.id}
              companyName={company.name ?? ""}
              initialPhone={company.phone ?? ""}
              initialTwilioNumber={company.twilio_phone_number ?? ""}
              isAdmin={admin}
            />
          </CollapsibleSection>
        </section>

        <section id="services-team" className={SECTION}>
          <CollapsibleSection
            title="Services & Team"
            description="Service catalog, pricing, technicians, and calendar"
            icon={<Wrench className="size-4.5 text-primary" />}
          >
            <ServicesSection
              companyId={company.id}
              initialServices={services ?? []}
              initialWebsiteUrl={company.website_url ?? ""}
              initialTechnicians={technicians ?? []}
            />

            <CalendarSection
              companyId={company.id}
              isConnected={!!company.google_calendar_token}
              calendarId={company.google_calendar_id ?? null}
            />
          </CollapsibleSection>
        </section>

        <section id="products-compliance" className={SECTION}>
          <CollapsibleSection
            title="Products & Compliance"
            description="Product catalog, technician licenses, and audit compliance"
            icon={<ShieldCheck className="size-4.5 text-primary" />}
          >
            <ProductsSection />
            <TechLicensesSection />
          </CollapsibleSection>
        </section>

        <section id="integrations-payments" className={SECTION}>
          <CollapsibleSection
            title="Integrations & Payments"
            description="Payment processing, data transfers, and connected services"
            icon={<CreditCard className="size-4.5 text-primary" />}
          >
            <StripeConnectSection
              connectAccountId={company.stripe_connect_account_id ?? null}
              chargesEnabled={company.stripe_connect_charges_enabled ?? false}
              payoutsEnabled={company.stripe_connect_payouts_enabled ?? false}
            />

            <ReminderTextsSection enabled={company.sms_reminders_enabled === true} />

            <LateFeeSection
              companyId={company.id}
              enabled={company.late_fee_enabled ?? false}
              days={company.late_fee_days ?? 30}
              amount={company.late_fee_amount ?? 25}
              feeType={company.late_fee_type ?? "flat"}
            />

            <FieldRoutesSection
              companyId={company.id}
              initialSubdomain={company.pestroutes_subdomain ?? null}
              initialApiKey={company.pestroutes_api_key ?? null}
              initialApiToken={company.pestroutes_api_token ?? null}
              isConnected={!!(company.pestroutes_subdomain && company.pestroutes_api_key && company.pestroutes_api_token)}
            />
          </CollapsibleSection>
        </section>

        <section id="billing-account" className={SECTION}>
          <CollapsibleSection
            title="Billing & Account"
            description="Subscription plan and account management"
            icon={<Receipt className="size-4.5 text-primary" />}
          >
            <BillingSection
              currentPlan={company.plan ?? "widget"}
              hasSubscription={!!company.stripe_subscription_id}
              hasCustomer={!!company.stripe_customer_id}
              signupPlan={company.signup_plan}
            />
          </CollapsibleSection>
        </section>

        <section id="danger-zone" className={`${SECTION} mt-6 border-t border-destructive/30 pt-6`}>
          <DeleteAccountSection companyName={company.name ?? "this company"} isAdmin={admin} />
        </section>

        <div className="flex gap-4 pt-2 text-xs text-muted-foreground">
          <Link href="/tos" className="hover:underline">Terms of Service</Link>
          <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
        </div>
      </div>
    </div>
  );
}
