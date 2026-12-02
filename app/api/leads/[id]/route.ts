import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

// GET: Single lead with messages (auth required)
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const db = createServiceClient();

    const { data: lead, error: leadError } = await db
      .from("leads")
      .select("*")
      .eq("id", id)
      .single();

    if (leadError || !lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    if (auth.companyId !== lead.company_id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { data: messages } = await db
      .from("messages")
      .select("*")
      .eq("lead_id", id)
      .order("created_at", { ascending: true });

    return NextResponse.json({ lead, messages: messages ?? [] });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// PATCH: Update lead fields (status, summary, etc.)
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();

    const allowedFields = [
      "status",
      "summary",
      "homeowner_name",
      "homeowner_phone",
      "homeowner_email",
      "address",
      "pest_type",
      "severity",
      "quoted_price",
      "booking_date",
      "booking_time",
    ];

    const updates: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (field in body) {
        updates[field] = body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No valid fields to update" },
        { status: 400 }
      );
    }

    const svc = createServiceClient();

    const { data: lead } = await svc
      .from("leads")
      .select("company_id")
      .eq("id", id)
      .single();

    if (!lead || auth.companyId !== lead.company_id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { data: updated, error } = await svc
      .from("leads")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      console.error("Failed to update lead:", error);
      return NextResponse.json(
        { error: "Failed to update lead" },
        { status: 500 }
      );
    }

    if (updates.status === "booked" && updated) {
      try {
        const { data: existing } = await svc
          .from("customers")
          .select("id")
          .eq("company_id", lead.company_id)
          .eq("lead_id", id)
          .maybeSingle();

        if (!existing) {
          const phoneMatch = updated.homeowner_phone
            ? await svc
                .from("customers")
                .select("id")
                .eq("company_id", lead.company_id)
                .eq("phone", updated.homeowner_phone)
                .maybeSingle()
            : { data: null };

          const emailMatch =
            !phoneMatch?.data && updated.homeowner_email
              ? await svc
                  .from("customers")
                  .select("id")
                  .eq("company_id", lead.company_id)
                  .eq("email", updated.homeowner_email)
                  .maybeSingle()
              : { data: null };

          if (!phoneMatch?.data && !emailMatch?.data) {
            const parts = (updated.homeowner_name ?? "Customer").split(" ");
            const { error: customerError } = await svc.from("customers").insert({
              company_id: lead.company_id,
              first_name: parts[0] || "Customer",
              last_name: parts.slice(1).join(" ") || "",
              email: updated.homeowner_email || null,
              phone: updated.homeowner_phone || null,
              address_line1: updated.address || "TBD",
              address_city: "",
              address_state: "",
              address_zip: "",
              source: "lead",
              lead_id: id,
            });
            if (customerError) {
              console.error("[lead-update] Creating the customer failed:", customerError);
              return NextResponse.json(
                { error: "The lead was saved, but its customer record could not be created." },
                { status: 500 }
              );
            }
          }
        }
      } catch (err) {
        console.error("[lead-update] Auto-convert to customer failed:", err);
      }
    }

    // No caller reads more than this; the lead screens update status locally.
    return NextResponse.json({ id: updated.id, status: updated.status });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// DELETE: Archive a lead (soft-delete)
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const svc = createServiceClient();

    const { data: lead } = await svc
      .from("leads")
      .select("company_id")
      .eq("id", id)
      .single();

    if (!lead || lead.company_id !== auth.companyId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { error } = await svc
      .from("leads")
      .update({ status: "archived", updated_at: new Date().toISOString() })
      .eq("id", id);

    if (error) {
      console.error("Failed to archive lead:", error);
      return NextResponse.json(
        { error: "Failed to archive lead" },
        { status: 500 }
      );
    }

    return NextResponse.json({ archived: true });
  } catch (err) {
    console.error("Archive error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
