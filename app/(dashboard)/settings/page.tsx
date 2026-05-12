import Link from "next/link";
import { BillingSection } from "./billing-section";
import { CompanyProfileSection } from "./company-profile-section";
import { CompanyContextSection } from "./company-context-section";
import { ServicePitchSection } from "./service-pitch-section";
import { ServiceAreaSection } from "./service-area-section";
import { RouteZonesSection } from "./route-zones-section";
import { FieldRoutesSection } from "./fieldroutes-section";
import { ProductsSection } from "./products-section";
import { TechLicensesSection } from "./tech-licenses-section";
import { DeleteAccountSection } from "./delete-account-section";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function SettingsPage() {
  const { company, admin } = await getCompanyForDashboard();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>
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

      <ServiceAreaSection
        companyId={company.id}
        initialArea={company.service_area ?? null}
      />

      <RouteZonesSection />

      <ServicePitchSection
        companyId={company.id}
        initialPitch={company.service_pitch ?? null}
      />

      <CompanyContextSection
        companyId={company.id}
        initialContext={company.company_context ?? null}
      />

      <ProductsSection />

      <TechLicensesSection />

      <FieldRoutesSection
        companyId={company.id}
        initialSubdomain={company.pestroutes_subdomain ?? null}
        initialApiKey={company.pestroutes_api_key ?? null}
        initialApiToken={company.pestroutes_api_token ?? null}
        isConnected={!!(company.pestroutes_subdomain && company.pestroutes_api_key && company.pestroutes_api_token)}
      />

      <BillingSection
        currentPlan={company.plan ?? "widget"}
        hasSubscription={!!company.stripe_subscription_id}
        hasCustomer={!!company.stripe_customer_id}
      />

      <DeleteAccountSection companyName={company.name ?? "this company"} isAdmin={admin} />

      <div className="flex gap-4 text-xs text-muted-foreground">
        <Link href="/tos" className="hover:underline">Terms of Service</Link>
        <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
      </div>
    </div>
  );
}
