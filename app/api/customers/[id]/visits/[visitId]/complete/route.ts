import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";
import { chargeCustomer } from "@/lib/stripe-connect";
import { sendInvoiceEmail } from "@/lib/resend";
import { calculateNextServiceDate, formatDateStr } from "@/lib/scheduling";
import { insertPlanVisitOnce, markVisitsGeneratedThrough } from "@/lib/visit-generation";

// Records a failed write so the response can report it instead of claiming
// everything was saved.
function recordFailure(
  step: string,
  error: { message: string } | null,
  failedSteps: string[],
  context?: Record<string, unknown>
) {
  if (!error) return;
  console.error(`[visit-complete] ${step} failed:`, { ...context, error });
  failedSteps.push(step);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; visitId: string }> }
) {
  const { id: customerId, visitId } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const svc = createServiceClient();

    const { data: visit } = await svc
      .from("service_visits")
      .select("*, service:services(name)")
      .eq("id", visitId)
      .eq("customer_id", customerId)
      .eq("company_id", auth.companyId)
      .single();

    if (!visit)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    const body = await request.json();
    const now = new Date().toISOString();

    const { error: completeError } = await svc
      .from("service_visits")
      .update({
        status: "completed",
        completed_at: now,
        tech_notes: body.tech_notes || null,
        updated_at: now,
      })
      .eq("id", visitId);

    if (completeError) {
      console.error("[visit-complete] Visit update failed:", completeError);
      return NextResponse.json({ error: "Could not complete visit" }, { status: 500 });
    }

    const failedSteps: string[] = [];

    const { data: customer } = await svc
      .from("customers")
      .select("*, company:companies(name, phone, stripe_connect_account_id, logo_url, default_tax_rate)")
      .eq("id", customerId)
      .eq("company_id", auth.companyId)
      .single();

    const companyData = customer?.company as unknown as {
      name: string;
      phone: string | null;
      stripe_connect_account_id: string | null;
      logo_url: string | null;
      default_tax_rate: number | null;
    };
    const connectedAccountId = companyData?.stripe_connect_account_id;

    let chargeResult = null;

    if (visit.service_plan_id) {
      const { data: plan } = await svc
        .from("service_plans")
        .select("*")
        .eq("id", visit.service_plan_id)
        .eq("company_id", auth.companyId)
        .single();

      if (plan) {
        if (
          plan.auto_charge &&
          customer?.stripe_customer_id &&
          plan.price > 0 &&
          connectedAccountId
        ) {
          try {
            const serviceName =
              (visit.service as unknown as { name: string })?.name ||
              "pest control service";
            chargeResult = await chargeCustomer(
              customer.stripe_customer_id,
              plan.price,
              `${serviceName} - ${customer.first_name} ${customer.last_name}`,
              connectedAccountId
            );

            const { error } = await svc
              .from("service_visits")
              .update({
                payment_status: "charged",
                amount_charged: plan.price,
                stripe_payment_intent_id: chargeResult.id,
              })
              .eq("id", visitId);
            recordFailure("save charge on visit", error, failedSteps, {
              payment_intent_id: chargeResult.id,
            });
          } catch (err) {
            console.error("[visit-complete] Charge failed:", err);
            const { error } = await svc
              .from("service_visits")
              .update({ payment_status: "failed", amount_charged: plan.price })
              .eq("id", visitId);
            recordFailure("save failed charge on visit", error, failedSteps);
          }
        }

        const nextDate = calculateNextServiceDate(plan, visit.scheduled_date);
        const nextDateStr = formatDateStr(nextDate);

        const { error: planError } = await svc
          .from("service_plans")
          .update({
            last_service_date: visit.scheduled_date,
            next_service_date: nextDateStr,
            updated_at: now,
          })
          .eq("id", plan.id);
        recordFailure("update service plan dates", planError, failedSteps);

        const { error: nextVisitError } = await insertPlanVisitOnce(svc, {
          company_id: visit.company_id,
          customer_id: customerId,
          service_plan_id: plan.id,
          service_id: visit.service_id,
          assigned_tech: plan.preferred_tech ?? visit.assigned_tech,
          scheduled_date: nextDateStr,
          scheduled_time_slot: plan.preferred_time_slot ?? visit.scheduled_time_slot,
          amount_charged: plan.price,
        });
        recordFailure("schedule next visit", nextVisitError, failedSteps);
        if (
          !nextVisitError &&
          (!plan.visits_generated_through || plan.visits_generated_through < nextDateStr)
        ) {
          await markVisitsGeneratedThrough(svc, plan.id, nextDateStr);
        }
      }
    }

    const amount = visit.amount_charged ?? null;
    const serviceName = (visit.service as unknown as { name: string })?.name || "Pest Control Service";
    if (visit.company_id) {
      try {
        const { data: numResult } = await svc.rpc("next_invoice_number", { p_company_id: visit.company_id });
        const invoiceNumber = numResult || `INV-${Date.now()}`;
        const price = chargeResult
          ? (visit.service_plan_id ? (await svc.from("service_plans").select("price").eq("id", visit.service_plan_id).eq("company_id", auth.companyId).single()).data?.price : null) ?? 0
          : amount ?? 0;

        if (price > 0) {
          const taxRate = companyData?.default_tax_rate ?? 0;
          const taxAmount = price * taxRate;
          const total = price + taxAmount;
          const dueDate = new Date();
          dueDate.setDate(dueDate.getDate() + 30);

          const { data: invoice, error: invoiceError } = await svc
            .from("invoices")
            .insert({
              company_id: visit.company_id,
              customer_id: customerId,
              visit_id: visitId,
              invoice_number: invoiceNumber,
              status: chargeResult ? "paid" : "draft",
              subtotal: price,
              tax_rate: taxRate,
              tax_amount: taxAmount,
              total,
              amount_paid: chargeResult ? total : 0,
              payment_method: chargeResult ? "card" : null,
              paid_at: chargeResult ? now : null,
              due_date: dueDate.toISOString().split("T")[0],
            })
            .select()
            .single();
          recordFailure("create invoice", invoiceError, failedSteps, {
            payment_intent_id: chargeResult?.id ?? null,
          });

          if (invoice) {
            const { error: lineError } = await svc.from("invoice_line_items").insert({
              invoice_id: invoice.id,
              description: `${serviceName} — ${visit.scheduled_date}`,
              quantity: 1,
              unit_price: price,
              total: price,
              service_id: visit.service_id || null,
            });
            recordFailure("save invoice line item", lineError, failedSteps, { invoice_id: invoice.id });

            const { error: flagError } = await svc
              .from("service_visits")
              .update({ invoice_sent: true })
              .eq("id", visitId);
            recordFailure("mark visit invoiced", flagError, failedSteps);

            // Auto-send invoice email if customer has email and invoice isn't already paid
            if (!chargeResult && customer?.email) {
              try {
                await sendInvoiceEmail(
                  {
                    name: `${customer.first_name} ${customer.last_name}`,
                    email: customer.email,
                  },
                  {
                    invoice_number: invoiceNumber,
                    total,
                    subtotal: price,
                    tax_rate: taxRate,
                    tax_amount: taxAmount,
                    amount_paid: 0,
                    due_date: dueDate.toISOString().split("T")[0],
                    notes: null,
                    additional_info: null,
                    created_at: now,
                    line_items: [
                      {
                        description: `${serviceName} — ${visit.scheduled_date}`,
                        quantity: 1,
                        unit_price: price,
                        total: price,
                      },
                    ],
                    payment_token: invoice.payment_token,
                  },
                  {
                    name: companyData?.name || "Your pest control company",
                    phone: companyData?.phone || null,
                    logo_url: companyData?.logo_url || null,
                  }
                );

                const { error: sentError } = await svc
                  .from("invoices")
                  .update({ status: "sent", sent_at: now, updated_at: now })
                  .eq("id", invoice.id);
                recordFailure("mark invoice sent", sentError, failedSteps, { invoice_id: invoice.id });
              } catch (err) {
                console.error("[visit-complete] Auto-send invoice email failed:", err);
              }
            }
          }
        }
      } catch (err) {
        console.error("[visit-complete] Auto-invoice failed:", err);
        failedSteps.push("create invoice");
      }
    }

    // The visit is completed (and the card may be charged), but something was
    // not saved. Say so, with the payment id so it can be reconciled by hand.
    if (failedSteps.length > 0) {
      return NextResponse.json(
        {
          error: "Visit completed, but some records were not saved",
          completed: true,
          charged: chargeResult ? true : false,
          payment_intent_id: chargeResult?.id ?? null,
          failed_steps: failedSteps,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      completed: true,
      charged: chargeResult ? true : false,
    });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
