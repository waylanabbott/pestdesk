import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";

async function getCompanyId(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase.from("companies").select("id").eq("user_id", userId).single();
  return data?.id ?? null;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const companyId = await getCompanyId(supabase, user.id);
    if (!companyId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await request.json();
    const { date_from, date_to } = body;

    const svc = createServiceClient();

    let query = svc
      .from("service_visits")
      .select("id, customer_id, service_id, amount_charged, scheduled_date, service:services(name), customer:customers(first_name, last_name)")
      .eq("company_id", companyId)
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
      const { data: numResult } = await svc.rpc("next_invoice_number", { p_company_id: companyId });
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

      const { data: invoice } = await svc
        .from("invoices")
        .insert({
          company_id: companyId,
          customer_id: customerId,
          invoice_number: invoiceNumber,
          subtotal,
          total: subtotal,
          due_date: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
        })
        .select()
        .single();

      if (invoice) {
        await svc.from("invoice_line_items").insert(
          lineItems.map((li) => ({ ...li, invoice_id: invoice.id }))
        );

        const visitIds = customerVisits.map((v) => v.id);
        await svc
          .from("service_visits")
          .update({ invoice_sent: true })
          .in("id", visitIds);

        created++;
      }
    }

    return NextResponse.json({ created, message: `Created ${created} invoices` });
  } catch (err) {
    console.error("Batch invoice error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
