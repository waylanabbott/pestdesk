import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data: invoice } = await db
      .from("invoices")
      .select("*, customer:customers(first_name, last_name, email, phone, address_line1, address_city, address_state, address_zip, stripe_customer_id, card_on_file)")
      .eq("id", id)
      .single();

    if (!invoice || invoice.company_id !== auth.companyId) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const { data: lineItems } = await db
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
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data: invoice } = await db
      .from("invoices")
      .select("company_id, status, tax_rate")
      .eq("id", id)
      .single();

    if (!invoice || invoice.company_id !== auth.companyId) {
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
      const { error: clearError } = await db.from("invoice_line_items").delete().eq("invoice_id", id);
      if (clearError) {
        console.error("[invoice-update] Clearing line items failed:", clearError);
        return NextResponse.json({ error: "Could not update the invoice. Nothing was changed." }, { status: 500 });
      }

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

      const { error: rowsError } = await db.from("invoice_line_items").insert(rows);
      if (rowsError) {
        // The old line items are already gone at this point.
        console.error("[invoice-update] Saving line items failed:", rowsError);
        return NextResponse.json(
          { error: "The invoice's line items could not be saved and are now empty. Add them again and save." },
          { status: 500 }
        );
      }
    }

    updates.updated_at = new Date().toISOString();

    const { data: updated, error } = await db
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
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data: invoice } = await db
      .from("invoices")
      .select("company_id, status")
      .eq("id", id)
      .single();

    if (!invoice || invoice.company_id !== auth.companyId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (invoice.status === "paid") {
      return NextResponse.json({ error: "Cannot delete paid invoices" }, { status: 400 });
    }

    const { error: itemsError } = await db.from("invoice_line_items").delete().eq("invoice_id", id);
    if (itemsError) {
      console.error("[invoice-delete] Deleting line items failed:", itemsError);
      return NextResponse.json({ error: "Delete failed" }, { status: 500 });
    }
    const { error } = await db.from("invoices").delete().eq("id", id);

    if (error) return NextResponse.json({ error: "Delete failed" }, { status: 500 });

    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
