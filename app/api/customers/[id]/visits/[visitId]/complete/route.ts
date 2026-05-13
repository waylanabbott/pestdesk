import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { chargeCustomer } from "@/lib/stripe-connect";
import { sendReminderSms } from "@/lib/twilio";
import { sendInvoiceEmail } from "@/lib/resend";
import { calculateNextServiceDate, formatDateStr } from "@/lib/scheduling";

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

    const { data: company } = await supabase
      .from("companies")
      .select("id")
      .eq("user_id", user.id)
      .single();
    if (!company)
      return NextResponse.json({ error: "No company" }, { status: 400 });

    const { data: visit } = await supabase
      .from("service_visits")
      .select("*, service:services(name)")
      .eq("id", visitId)
      .eq("customer_id", customerId)
      .eq("company_id", company.id)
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
      .select("*, company:companies(name, phone, stripe_connect_account_id, logo_url, default_tax_rate)")
      .eq("id", customerId)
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

        const nextDate = calculateNextServiceDate(plan, visit.scheduled_date);
        const nextDateStr = formatDateStr(nextDate);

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
          assigned_tech: plan.preferred_tech ?? visit.assigned_tech,
          scheduled_date: nextDateStr,
          scheduled_time_slot: plan.preferred_time_slot ?? visit.scheduled_time_slot,
          amount_charged: plan.price,
        });
      }
    }

    const amount = visit.amount_charged ?? null;
    const serviceName = (visit.service as unknown as { name: string })?.name || "Pest Control Service";
    if (visit.company_id) {
      try {
        const svc = createServiceClient();
        const { data: numResult } = await svc.rpc("next_invoice_number", { p_company_id: visit.company_id });
        const invoiceNumber = numResult || `INV-${Date.now()}`;
        const price = chargeResult
          ? (visit.service_plan_id ? (await supabase.from("service_plans").select("price").eq("id", visit.service_plan_id).single()).data?.price : null) ?? 0
          : amount ?? 0;

        if (price > 0) {
          const taxRate = companyData?.default_tax_rate ?? 0;
          const taxAmount = price * taxRate;
          const total = price + taxAmount;
          const dueDate = new Date();
          dueDate.setDate(dueDate.getDate() + 30);

          const { data: invoice } = await svc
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

          if (invoice) {
            await svc.from("invoice_line_items").insert({
              invoice_id: invoice.id,
              description: `${serviceName} — ${visit.scheduled_date}`,
              quantity: 1,
              unit_price: price,
              total: price,
              service_id: visit.service_id || null,
            });

            await supabase
              .from("service_visits")
              .update({ invoice_sent: true })
              .eq("id", visitId);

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

                await svc
                  .from("invoices")
                  .update({ status: "sent", sent_at: now, updated_at: now })
                  .eq("id", invoice.id);
              } catch (err) {
                console.error("[visit-complete] Auto-send invoice email failed:", err);
              }
            }
          }
        }
      } catch (err) {
        console.error("[visit-complete] Auto-invoice failed:", err);
      }
    }

    if (customer?.phone) {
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
