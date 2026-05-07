import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { chargeCustomer, isConnectConfigured } from "@/lib/stripe-connect";
import { sendReminderSms } from "@/lib/twilio";

const INTERVAL_DAYS: Record<string, number> = {
  monthly: 30,
  quarterly: 90,
  semi_annual: 180,
  annual: 365,
};

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; visitId: string }> }
) {
  const { id: customerId, visitId } = await params;
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: visit } = await supabase
      .from("service_visits")
      .select("*, service:services(name)")
      .eq("id", visitId)
      .single();

    if (!visit)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const body = await request.json();
    const now = new Date().toISOString();

    await supabase
      .from("service_visits")
      .update({
        status: "completed",
        completed_at: now,
        tech_notes: body.tech_notes || null,
        updated_at: now,
      })
      .eq("id", visitId);

    const { data: customer } = await supabase
      .from("customers")
      .select("*, company:companies(name, phone)")
      .eq("id", customerId)
      .single();

    let chargeResult = null;

    if (visit.service_plan_id) {
      const { data: plan } = await supabase
        .from("service_plans")
        .select("*")
        .eq("id", visit.service_plan_id)
        .single();

      if (plan) {
        if (
          plan.auto_charge &&
          customer?.stripe_customer_id &&
          plan.price > 0 &&
          isConnectConfigured()
        ) {
          try {
            const serviceName =
              (visit.service as unknown as { name: string })?.name ||
              "pest control service";
            chargeResult = await chargeCustomer(
              customer.stripe_customer_id,
              plan.price,
              `${serviceName} - ${customer.first_name} ${customer.last_name}`
            );

            await supabase
              .from("service_visits")
              .update({
                payment_status: "charged",
                amount_charged: plan.price,
                stripe_payment_intent_id: chargeResult.id,
              })
              .eq("id", visitId);
          } catch (err) {
            console.error("[visit-complete] Charge failed:", err);
            await supabase
              .from("service_visits")
              .update({ payment_status: "failed", amount_charged: plan.price })
              .eq("id", visitId);
          }
        }

        const days = INTERVAL_DAYS[plan.interval] ?? 30;
        const nextDate = new Date(visit.scheduled_date);
        nextDate.setDate(nextDate.getDate() + days);
        const nextDateStr = nextDate.toISOString().split("T")[0];

        await supabase
          .from("service_plans")
          .update({
            last_service_date: visit.scheduled_date,
            next_service_date: nextDateStr,
            updated_at: now,
          })
          .eq("id", plan.id);

        await supabase.from("service_visits").insert({
          company_id: visit.company_id,
          customer_id: customerId,
          service_plan_id: plan.id,
          service_id: visit.service_id,
          assigned_tech: visit.assigned_tech,
          scheduled_date: nextDateStr,
          amount_charged: plan.price,
        });
      }
    }

    if (customer?.phone) {
      const companyData = customer.company as unknown as {
        name: string;
        phone: string | null;
      };
      try {
        await sendReminderSms(customer.phone, {
          companyName: companyData?.name || "Your pest control company",
          serviceName:
            (visit.service as unknown as { name: string })?.name ||
            "pest control",
          scheduledAt: now,
        });
      } catch (err) {
        console.error("[visit-complete] SMS failed:", err);
      }
    }

    return NextResponse.json({
      completed: true,
      charged: chargeResult ? true : false,
    });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
