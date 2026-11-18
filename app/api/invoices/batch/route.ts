import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

// Ends the batch at the first failed write and says how far it got.
function stopped(created: number, reason: string) {
  const count = created === 1 ? "1 invoice" : String(created) + " invoices";
  return NextResponse.json(
    { created, error: "Created " + count + ", then stopped: " + reason + "." },
    { status: 500 }
  );
}

export async function POST(request: Request) {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const { date_from, date_to } = body;

    const svc = createServiceClient();

    let query = svc
      .from("service_visits")
      .select("id, customer_id, service_id, amount_charged, scheduled_date, service:services(name), customer:customers(first_name, last_name)")
      .eq("company_id", auth.companyId)
      .eq("status", "completed")
      .eq("invoice_sent", false)
      .gt("amount_charged", 0);

    if (date_from) query = query.gte("scheduled_date", date_from);
    if (date_to) query = query.lte("scheduled_date", date_to);

    const { data: visits } = await query.order("scheduled_date");

    if (!visits?.length) {
      return NextResponse.json({ created: 0, message: "No uninvoiced visits found" });
    }

    const byCustomer: Record<string, typeof visits> = {};
    for (const v of visits) {
      if (!byCustomer[v.customer_id]) byCustomer[v.customer_id] = [];
      byCustomer[v.customer_id].push(v);
    }

    let created = 0;

    for (const [customerId, customerVisits] of Object.entries(byCustomer)) {
      const { data: numResult } = await svc.rpc("next_invoice_number", { p_company_id: auth.companyId });
      const invoiceNumber = numResult || `INV-${Date.now()}`;

      const lineItems = customerVisits.map((v) => {
        const svcData = Array.isArray(v.service) ? v.service[0] : v.service;
        return {
          description: `${(svcData as { name: string } | null)?.name || "Service"} — ${v.scheduled_date}`,
          quantity: 1,
          unit_price: v.amount_charged!,
          total: v.amount_charged!,
          service_id: v.service_id,
        };
      });

      const subtotal = lineItems.reduce((s, li) => s + li.total, 0);

      const { data: invoice, error: invoiceError } = await svc
        .from("invoices")
        .insert({
          company_id: auth.companyId,
          customer_id: customerId,
          invoice_number: invoiceNumber,
          subtotal,
          total: subtotal,
          due_date: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
        })
        .select()
        .single();

      if (invoiceError || !invoice) {
        console.error("[invoice-batch] Creating an invoice failed:", invoiceError);
        return stopped(created, "an invoice could not be created");
      }

      const { error: itemsError } = await svc.from("invoice_line_items").insert(
        lineItems.map((li) => ({ ...li, invoice_id: invoice.id }))
      );
      if (itemsError) {
        console.error("[invoice-batch] Saving line items failed:", itemsError);
        // Take the empty invoice back out so it is not left as a blank draft.
        const { error: undoError } = await svc.from("invoices").delete().eq("id", invoice.id);
        if (undoError) {
          console.error("[invoice-batch] Removing the empty invoice failed:", undoError);
          return stopped(created, `invoice ${invoiceNumber} was created without line items; delete it`);
        }
        return stopped(created, "an invoice's line items could not be saved");
      }

      const visitIds = customerVisits.map((v) => v.id);
      const { error: visitsError } = await svc
        .from("service_visits")
        .update({ invoice_sent: true })
        .in("id", visitIds);
      created++;
      if (visitsError) {
        // Left unmarked, these visits would be invoiced again by the next batch.
        console.error("[invoice-batch] Marking visits as invoiced failed:", { visitIds, error: visitsError });
        return stopped(
          created,
          `invoice ${invoiceNumber} was created but its visits were not marked as invoiced; do not run the batch again until that is fixed`
        );
      }
    }

    return NextResponse.json({ created, message: `Created ${created} invoices` });
  } catch (err) {
    console.error("Batch invoice error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
