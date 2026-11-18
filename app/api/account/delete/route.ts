import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { isAdminEmail, getImpersonatedCompanyId } from "@/lib/admin";
import { getStripe } from "@/lib/stripe";

// Company-scoped tables, children first.
const COMPANY_TABLES = [
  "invoices",
  "service_agreements",
  "contract_templates",
  "service_visits",
  "service_plans",
  "appointments",
  "leads",
  "customers",
  "route_zones",
  "services",
  "technicians",
];

// Stops the deletion. Everything after the failed step, including the company
// row and the login, is left in place.
function deleteFailed(step: string, error: unknown) {
  console.error(`[account-delete] Stopped at ${step}:`, error);
  return NextResponse.json(
    { error: "Account deletion stopped before it finished", failed_at: step },
    { status: 500 }
  );
}

export async function DELETE() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const svc = createServiceClient();
  const admin = isAdminEmail(user.email);

  let companyId: string;

  if (admin) {
    const impersonatingId = await getImpersonatedCompanyId();
    if (impersonatingId) {
      companyId = impersonatingId;
    } else {
      const { data: company } = await svc
        .from("companies")
        .select("id")
        .eq("user_id", user.id)
        .single();
      if (!company) {
        return NextResponse.json({ error: "No company found" }, { status: 404 });
      }
      companyId = company.id;
    }
  } else {
    const { data: company } = await svc
      .from("companies")
      .select("id")
      .eq("user_id", user.id)
      .single();
    if (!company) {
      return NextResponse.json({ error: "No company found" }, { status: 404 });
    }
    companyId = company.id;
  }

  // Fetch company record before deletion for cleanup. Without it the Stripe
  // subscription could not be cancelled afterwards, so nothing is deleted.
  const { data: companyRecord, error: companyReadError } = await svc
    .from("companies")
    .select("user_id, stripe_customer_id, stripe_subscription_id")
    .eq("id", companyId)
    .single();
  if (companyReadError || !companyRecord) return deleteFailed("company lookup", companyReadError);

  // Delete in dependency order — children first
  const { error: messagesError } = await svc.from("messages").delete().eq("company_id", companyId);
  if (messagesError) return deleteFailed("messages", messagesError);

  const { data: invoices, error: invoiceLookupError } = await svc
    .from("invoices")
    .select("id")
    .eq("company_id", companyId);
  if (invoiceLookupError) return deleteFailed("invoice lookup", invoiceLookupError);

  const { error: lineItemsError } = await svc
    .from("invoice_line_items")
    .delete()
    .in("invoice_id", invoices?.map((i) => i.id) ?? []);
  if (lineItemsError) return deleteFailed("invoice_line_items", lineItemsError);

  for (const table of COMPANY_TABLES) {
    const { error } = await svc.from(table).delete().eq("company_id", companyId);
    if (error) return deleteFailed(table, error);
  }

  const { error: companyError } = await svc.from("companies").delete().eq("id", companyId);
  if (companyError) return deleteFailed("companies", companyError);

  // Billing stops only now, after every delete has succeeded. A deletion that
  // stopped part-way returns above, so an account that still exists keeps its
  // subscription.
  let billingCancelled = true;
  if (companyRecord.stripe_subscription_id || companyRecord.stripe_customer_id) {
    try {
      const stripe = getStripe();
      if (companyRecord.stripe_subscription_id) {
        await stripe.subscriptions.cancel(companyRecord.stripe_subscription_id);
      }
      if (companyRecord.stripe_customer_id) {
        await stripe.customers.del(companyRecord.stripe_customer_id);
      }
    } catch (err) {
      // The account is gone but may still be billed: this needs a person.
      billingCancelled = false;
      console.error("[account-delete] Account deleted but Stripe was NOT cancelled:", {
        company_id: companyId,
        stripe_subscription_id: companyRecord.stripe_subscription_id,
        stripe_customer_id: companyRecord.stripe_customer_id,
        error: err,
      });
    }
  }

  // Delete the auth user so the email can be reused
  if (companyRecord?.user_id) {
    try {
      const { error } = await svc.auth.admin.deleteUser(companyRecord.user_id);
      if (error) console.error("[account-delete] Auth user cleanup failed:", error);
    } catch (err) {
      console.error("[account-delete] Auth user cleanup failed:", err);
    }
  }

  if (!admin) {
    await supabase.auth.signOut();
  }

  return NextResponse.json({ deleted: true, billing_cancelled: billingCancelled });
}
