import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { sendInvoiceEmail } from "@/lib/resend";
import {
  createStripeInvoice,
  sendStripeInvoice,
  finalizeStripeInvoice,
} from "@/lib/stripe-connect";

async function getCompanyId(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase.from("companies").select("id").eq("user_id", userId).single();
  return data?.id ?? null;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const companyId = await getCompanyId(supabase, user.id);

    const svc = createServiceClient();

    const { data: invoice } = await svc
      .from("invoices")
      .select("*, customer:customers(first_name, last_name, email, stripe_customer_id)")
      .eq("id", id)
      .single();

    if (!invoice || !companyId || invoice.company_id !== companyId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (invoice.status !== "draft" && invoice.status !== "sent") {
      return NextResponse.json({ error: "Invoice cannot be sent in current state" }, { status: 400 });
    }

    const customer = Array.isArray(invoice.customer) ? invoice.customer[0] : invoice.customer;

    if (!customer?.email) {
      return NextResponse.json({ error: "Customer has no email address" }, { status: 400 });
    }

    const { data: lineItems } = await svc
      .from("invoice_line_items")
      .select("*")
      .eq("invoice_id", id);

    const { data: company } = await svc
      .from("companies")
      .select("name, phone, logo_url, stripe_connect_account_id")
      .eq("id", companyId)
      .single();

    const connectedAccountId = company?.stripe_connect_account_id;
    const now = new Date().toISOString();

    const emailResult = await sendInvoiceEmail(
      {
        name: `${customer.first_name} ${customer.last_name}`,
        email: customer.email,
      },
      {
        invoice_number: invoice.invoice_number,
        total: invoice.total,
        subtotal: invoice.subtotal,
        tax_rate: invoice.tax_rate,
        tax_amount: invoice.tax_amount,
        amount_paid: invoice.amount_paid ?? 0,
        due_date: invoice.due_date,
        notes: invoice.notes,
        additional_info: invoice.additional_info ?? null,
        created_at: invoice.created_at,
        line_items: (lineItems ?? []).map((li) => ({
          description: li.description,
          quantity: li.quantity,
          unit_price: li.unit_price,
          total: li.total,
        })),
        payment_token: invoice.payment_token,
      },
      {
        name: company?.name || "Your pest control company",
        phone: company?.phone || null,
        logo_url: company?.logo_url || null,
      }
    );

    if (connectedAccountId && customer.stripe_customer_id) {
      try {
        let stripeInvoice;
        if (!invoice.stripe_invoice_id) {
          stripeInvoice = await createStripeInvoice(
            {
              stripeCustomerId: customer.stripe_customer_id,
              lineItems: (lineItems ?? []).map((li) => ({
                description: li.description,
                amount: li.unit_price,
                quantity: li.quantity,
              })),
              dueDate: invoice.due_date ? new Date(invoice.due_date) : undefined,
              memo: invoice.notes || undefined,
            },
            connectedAccountId
          );

          await svc
            .from("invoices")
            .update({ stripe_invoice_id: stripeInvoice.id, updated_at: now })
            .eq("id", id);
        } else {
          stripeInvoice = { id: invoice.stripe_invoice_id };
        }

        await finalizeStripeInvoice(stripeInvoice.id, connectedAccountId);
        await sendStripeInvoice(stripeInvoice.id, connectedAccountId);
      } catch (err) {
        console.error("[invoice-send] Stripe send failed (email still sent):", err);
      }
    }

    await svc
      .from("invoices")
      .update({ status: "sent", sent_at: now, updated_at: now })
      .eq("id", id);

    return NextResponse.json({
      sent: true,
      email_sent: emailResult.sent,
    });
  } catch (err) {
    console.error("Invoice send error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
