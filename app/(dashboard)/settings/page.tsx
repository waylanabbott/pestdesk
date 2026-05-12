import Link from "next/link";
import { Separator } from "@/components/ui/separator";
import { getCompanyForDashboard } from "@/lib/admin";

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
import { FieldRoutesSection } from "./fieldroutes-section";
import { BillingSection } from "./billing-section";
import { DeleteAccountSection } from "./delete-account-section";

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
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Settings</h1>

      {/* ── Business ─────────────────────────────────── */}
      <section className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold">Business</h2>
          <p className="text-sm text-muted-foreground">
            Company profile, website import, and service area.
          </p>
        </div>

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
      </section>

      <Separator />

      {/* ── AI & Widget ──────────────────────────────── */}
      <section className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold">AI & Widget</h2>
          <p className="text-sm text-muted-foreground">
            AI persona, chat behavior, service pitch, and embed code.
          </p>
        </div>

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
      </section>

      <Separator />

      {/* ── Services & Team ──────────────────────────── */}
      <section className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold">Services & Team</h2>
          <p className="text-sm text-muted-foreground">
            Service catalog, pricing, technicians, and scheduling.
          </p>
        </div>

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
      </section>

      <Separator />

      {/* ── Products & Compliance ────────────────────── */}
      <section className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold">Products & Compliance</h2>
          <p className="text-sm text-muted-foreground">
            Product catalog, technician licenses, and audit compliance.
          </p>
        </div>

        <ProductsSection />
        <TechLicensesSection />
      </section>

      <Separator />

      {/* ── Integrations & Payments ──────────────────── */}
      <section className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold">Integrations & Payments</h2>
          <p className="text-sm text-muted-foreground">
            Payment processing, data transfers, and connected services.
          </p>
        </div>

        <StripeConnectSection
          connectAccountId={company.stripe_connect_account_id ?? null}
          chargesEnabled={company.stripe_connect_charges_enabled ?? false}
          payoutsEnabled={company.stripe_connect_payouts_enabled ?? false}
        />

        <FieldRoutesSection
          companyId={company.id}
          initialSubdomain={company.pestroutes_subdomain ?? null}
          initialApiKey={company.pestroutes_api_key ?? null}
          initialApiToken={company.pestroutes_api_token ?? null}
          isConnected={!!(company.pestroutes_subdomain && company.pestroutes_api_key && company.pestroutes_api_token)}
        />
      </section>

      <Separator />

      {/* ── Billing & Account ────────────────────────── */}
      <section className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold">Billing & Account</h2>
          <p className="text-sm text-muted-foreground">
            Subscription plan and account management.
          </p>
        </div>

        <BillingSection
          currentPlan={company.plan ?? "widget"}
          hasSubscription={!!company.stripe_subscription_id}
          hasCustomer={!!company.stripe_customer_id}
        />

        <DeleteAccountSection companyName={company.name ?? "this company"} isAdmin={admin} />
      </section>

      <div className="flex gap-4 text-xs text-muted-foreground">
        <Link href="/tos" className="hover:underline">Terms of Service</Link>
        <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
      </div>
    </div>
  );
}
