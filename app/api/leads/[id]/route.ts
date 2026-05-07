import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";

async function getCompanyId(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase
    .from("companies")
    .select("id")
    .eq("user_id", userId)
    .single();
  return data?.id ?? null;
}

// GET: Single lead with messages (auth required)
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: lead, error: leadError } = await supabase
      .from("leads")
      .select("*")
      .eq("id", id)
      .single();

    if (leadError || !lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    const companyId = await getCompanyId(supabase, user.id);
    if (!companyId || companyId !== lead.company_id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { data: messages } = await supabase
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
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    const allowedFields = [
      "status",
      "summary",
      "homeowner_name",
      "phone",
      "email",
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

    const { data: lead } = await supabase
      .from("leads")
      .select("company_id")
      .eq("id", id)
      .single();

    const companyId = await getCompanyId(supabase, user.id);
    if (!lead || !companyId || companyId !== lead.company_id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { data: updated, error } = await supabase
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
        const svc = createServiceClient();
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
            await svc.from("customers").insert({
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
          }
        }
      } catch (err) {
        console.error("[lead-update] Auto-convert to customer failed:", err);
      }
    }

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// DELETE: Remove a lead and its messages
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify ownership with user's session
    const companyId = await getCompanyId(supabase, user.id);
    if (!companyId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    // Use service client for the actual delete to bypass RLS
    const svc = createServiceClient();

    const { data: lead } = await svc
      .from("leads")
      .select("company_id")
      .eq("id", id)
      .single();

    if (!lead || lead.company_id !== companyId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await svc.from("messages").delete().eq("lead_id", id);
    await svc.from("appointments").delete().eq("lead_id", id);
    await svc.from("customers").update({ lead_id: null }).eq("lead_id", id);
    const { error } = await svc.from("leads").delete().eq("id", id);

    if (error) {
      console.error("Failed to delete lead:", error);
      return NextResponse.json(
        { error: "Failed to delete lead" },
        { status: 500 }
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("Delete error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
