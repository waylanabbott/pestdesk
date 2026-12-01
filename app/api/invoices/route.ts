import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { belongsToCompany, getAuthedCompanyId } from "@/lib/api-auth";

export async function GET(request: Request) {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const svc = createServiceClient();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const customerId = searchParams.get("customer_id");

    let query = svc
      .from("invoices")
      .select("*, customer:customers(first_name, last_name, email, phone)")
      .eq("company_id", auth.companyId)
      .order("created_at", { ascending: false });

    if (status && status !== "all") {
      query = query.eq("status", status);
    }
    if (customerId) {
      query = query.eq("customer_id", customerId);
    }

    const { data, error } = await query.limit(100);
    if (error) return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });

    return NextResponse.json(data ?? []);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const { customer_id, line_items, due_date, notes, visit_id, tax_rate, additional_info } = body;

    if (!customer_id || !line_items?.length) {
      return NextResponse.json({ error: "customer_id and line_items required" }, { status: 400 });
    }

    const svc = createServiceClient();

    const lineServiceIds: string[] = line_items
      .map((item: { service_id?: string }) => item.service_id)
      .filter(Boolean);
    const idsToCheck = [
      belongsToCompany(svc, "customers", customer_id, auth.companyId),
      visit_id ? belongsToCompany(svc, "service_visits", visit_id, auth.companyId) : true,
      ...lineServiceIds.map((id) => belongsToCompany(svc, "services", id, auth.companyId)),
    ];
    if ((await Promise.all(idsToCheck)).includes(false)) {
      return NextResponse.json({ error: "Customer, visit or service not found" }, { status: 404 });
    }

    const { data: numResult } = await svc.rpc("next_invoice_number", { p_company_id: auth.companyId });
    const invoiceNumber = numResult || `INV-${Date.now()}`;

    const taxRateNum = parseFloat(tax_rate) || 0;
    const subtotal = line_items.reduce(
      (sum: number, item: { quantity: number; unit_price: number }) =>
        sum + (item.quantity || 1) * item.unit_price,
      0
    );
    const taxAmount = Math.round(subtotal * taxRateNum * 100) / 100;
    const total = Math.round((subtotal + taxAmount) * 100) / 100;

    const { data: invoice, error: invError } = await svc
      .from("invoices")
      .insert({
        company_id: auth.companyId,
        customer_id,
        visit_id: visit_id || null,
        invoice_number: invoiceNumber,
        subtotal,
        tax_rate: taxRateNum,
        tax_amount: taxAmount,
        total,
        due_date: due_date || null,
        notes: notes || null,
        additional_info: additional_info || null,
      })
      .select()
      .single();

    if (invError || !invoice) {
      console.error("Invoice create error:", invError);
      return NextResponse.json({ error: "Failed to create invoice" }, { status: 500 });
    }

    const lineItemRows = line_items.map(
      (item: { description: string; quantity: number; unit_price: number; service_id?: string }) => ({
        invoice_id: invoice.id,
        description: item.description,
        quantity: item.quantity || 1,
        unit_price: item.unit_price,
        total: Math.round((item.quantity || 1) * item.unit_price * 100) / 100,
        service_id: item.service_id || null,
      })
    );

    const { error: itemsError } = await svc.from("invoice_line_items").insert(lineItemRows);
    if (itemsError) {
      console.error("Invoice line items error:", itemsError);
      // Take the empty invoice back out so it is not left as a blank draft.
      const { error: undoError } = await svc.from("invoices").delete().eq("id", invoice.id);
      if (undoError) console.error("Removing the empty invoice failed:", undoError);
      return NextResponse.json({ error: "Failed to create invoice" }, { status: 500 });
    }

    return NextResponse.json(invoice);
  } catch (err) {
    console.error("Invoice POST error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
