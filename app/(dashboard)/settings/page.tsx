import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BillingSection } from "./billing-section";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: company } = await supabase
    .from("companies")
    .select("*")
    .eq("user_id", user.id)
    .single();

  if (!company) redirect("/signup");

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

      <BillingSection
        currentPlan={company.plan ?? "widget"}
        hasSubscription={!!company.stripe_subscription_id}
        hasCustomer={!!company.stripe_customer_id}
      />
    </div>
  );
}
