import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function getCompanyId(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase.from("companies").select("id").eq("user_id", userId).single();
  return data?.id ?? null;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const companyId = await getCompanyId(supabase, user.id);
    if (!companyId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const { data: invoice } = await supabase
      .from("invoices")
      .select("*, customer:customers(first_name, last_name, email, phone, address_line1, address_city, address_state, address_zip, stripe_customer_id, card_on_file)")
      .eq("id", id)
      .single();

    if (!invoice || invoice.company_id !== companyId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const { data: lineItems } = await supabase
      .from("invoice_line_items")
      .select("*")
      .eq("invoice_id", id)
      .order("created_at");

    return NextResponse.json({ invoice, line_items: lineItems ?? [] });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const companyId = await getCompanyId(supabase, user.id);

    const { data: invoice } = await supabase
      .from("invoices")
      .select("company_id, status, tax_rate")
      .eq("id", id)
      .single();

    if (!invoice || !companyId || invoice.company_id !== companyId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (invoice.status !== "draft") {
      return NextResponse.json({ error: "Only draft invoices can be edited" }, { status: 400 });
    }

    const body = await request.json();
    const allowed = ["due_date", "notes", "tax_rate"];
    const updates: Record<string, unknown> = {};
    for (const f of allowed) {
      if (f in body) updates[f] = body[f];
    }

    if (body.line_items) {
      await supabase.from("invoice_line_items").delete().eq("invoice_id", id);

      const subtotal = body.line_items.reduce(
        (sum: number, item: { quantity: number; unit_price: number }) =>
          sum + (item.quantity || 1) * item.unit_price,
        0
      );
      const taxRate = parseFloat(body.tax_rate ?? invoice.tax_rate) || 0;
      const taxAmount = Math.round(subtotal * taxRate * 100) / 100;

      updates.subtotal = subtotal;
      updates.tax_rate = taxRate;
      updates.tax_amount = taxAmount;
      updates.total = Math.round((subtotal + taxAmount) * 100) / 100;

      const rows = body.line_items.map(
        (item: { description: string; quantity: number; unit_price: number; service_id?: string }) => ({
          invoice_id: id,
          description: item.description,
          quantity: item.quantity || 1,
          unit_price: item.unit_price,
          total: Math.round((item.quantity || 1) * item.unit_price * 100) / 100,
          service_id: item.service_id || null,
        })
      );

      await supabase.from("invoice_line_items").insert(rows);
    }

    updates.updated_at = new Date().toISOString();

    const { data: updated, error } = await supabase
      .from("invoices")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) return NextResponse.json({ error: "Update failed" }, { status: 500 });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const companyId = await getCompanyId(supabase, user.id);

    const { data: invoice } = await supabase
      .from("invoices")
      .select("company_id, status")
      .eq("id", id)
      .single();

    if (!invoice || !companyId || invoice.company_id !== companyId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (invoice.status === "paid") {
      return NextResponse.json({ error: "Cannot delete paid invoices" }, { status: 400 });
    }

    await supabase.from("invoice_line_items").delete().eq("invoice_id", id);
    const { error } = await supabase.from("invoices").delete().eq("id", id);

    if (error) return NextResponse.json({ error: "Delete failed" }, { status: 500 });

    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
