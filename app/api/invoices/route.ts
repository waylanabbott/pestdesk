import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";

async function getCompanyId(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase.from("companies").select("id").eq("user_id", userId).single();
  return data?.id ?? null;
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const companyId = await getCompanyId(supabase, user.id);
    if (!companyId) return NextResponse.json({ error: "No company" }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const customerId = searchParams.get("customer_id");

    let query = supabase
      .from("invoices")
      .select("*, customer:customers(first_name, last_name, email, phone)")
      .eq("company_id", companyId)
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
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const companyId = await getCompanyId(supabase, user.id);
    if (!companyId) return NextResponse.json({ error: "No company" }, { status: 403 });

    const body = await request.json();
    const { customer_id, line_items, due_date, notes, visit_id, tax_rate, additional_info } = body;

    if (!customer_id || !line_items?.length) {
      return NextResponse.json({ error: "customer_id and line_items required" }, { status: 400 });
    }

    const svc = createServiceClient();

    const { data: numResult } = await svc.rpc("next_invoice_number", { p_company_id: companyId });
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
        company_id: companyId,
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

    await svc.from("invoice_line_items").insert(lineItemRows);

    return NextResponse.json(invoice);
  } catch (err) {
    console.error("Invoice POST error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
