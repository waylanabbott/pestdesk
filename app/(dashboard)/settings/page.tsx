import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BillingSection } from "./billing-section";
import { CompanyContextSection } from "./company-context-section";
import { ServicePitchSection } from "./service-pitch-section";
import { ServiceAreaSection } from "./service-area-section";
import { RouteZonesSection } from "./route-zones-section";
import { FieldRoutesSection } from "./fieldroutes-section";
import { getCompanyForDashboard } from "@/lib/admin";

export default async function SettingsPage() {
  const { company } = await getCompanyForDashboard();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>
      <Card>
        <CardHeader>
          <CardTitle>Company Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="text-sm text-muted-foreground">Company Name</p>
            <p className="font-medium">{company.name}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Email</p>
            <p className="font-medium">{company.email}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Plan</p>
            <p className="font-medium capitalize">{company.plan?.replace("_", " ") ?? "Widget"}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Company ID</p>
            <p className="font-mono text-sm">{company.id}</p>
          </div>
        </CardContent>
      </Card>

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

      <div className="flex gap-4 text-xs text-muted-foreground">
        <Link href="/tos" className="hover:underline">Terms of Service</Link>
        <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
      </div>
    </div>
  );
}
