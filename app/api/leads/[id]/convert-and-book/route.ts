import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const auth = await getAuthedCompanyId();
    if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const { scheduled_date, scheduled_time_slot } = body;

    if (!scheduled_date) {
      return NextResponse.json({ error: "scheduled_date is required" }, { status: 400 });
    }

    const db = createServiceClient();

    const { data: lead } = await db
      .from("leads")
      .select("*")
      .eq("id", id)
      .single();

    if (!lead || lead.company_id !== auth.companyId) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    let customerId: string | null = null;

    const { data: existingByLead } = await db
      .from("customers")
      .select("id")
      .eq("company_id", auth.companyId)
      .eq("lead_id", id)
      .maybeSingle();

    if (existingByLead) {
      customerId = existingByLead.id;
    } else {
      const phoneMatch = lead.homeowner_phone
        ? await db
            .from("customers")
            .select("id")
            .eq("company_id", auth.companyId)
            .eq("phone", lead.homeowner_phone)
            .maybeSingle()
        : { data: null };

      const emailMatch =
        !phoneMatch?.data && lead.homeowner_email
          ? await db
              .from("customers")
              .select("id")
              .eq("company_id", auth.companyId)
              .eq("email", lead.homeowner_email)
              .maybeSingle()
          : { data: null };

      const matchedCustomerId = phoneMatch?.data?.id ?? emailMatch?.data?.id ?? null;

      if (matchedCustomerId) {
        customerId = matchedCustomerId;
        const { error: linkErr } = await db
          .from("customers")
          .update({ lead_id: id })
          .eq("id", customerId);

        if (linkErr) {
          console.error("[convert-and-book] Linking customer to lead failed:", linkErr);
          return NextResponse.json({ error: "Failed to link customer" }, { status: 500 });
        }
      } else {
        const parts = (lead.homeowner_name ?? "Customer").split(" ");
        const { data: newCustomer, error: custErr } = await db
          .from("customers")
          .insert({
            company_id: auth.companyId,
            first_name: parts[0] || "Customer",
            last_name: parts.slice(1).join(" ") || "",
            email: lead.homeowner_email || null,
            phone: lead.homeowner_phone || null,
            address_line1: lead.address || "TBD",
            address_city: "",
            address_state: "",
            address_zip: "",
            source: "lead",
            lead_id: id,
          })
          .select("id")
          .single();

        if (custErr || !newCustomer) {
          console.error("[convert-and-book] Customer creation failed:", custErr);
          return NextResponse.json({ error: "Failed to create customer" }, { status: 500 });
        }
        customerId = newCustomer.id;
      }
    }

    const { data: visit, error: visitErr } = await db
      .from("service_visits")
      .insert({
        company_id: auth.companyId,
        customer_id: customerId,
        service_id: lead.quoted_service_id ?? null,
        scheduled_date,
        scheduled_time_slot: scheduled_time_slot || null,
        status: "scheduled",
        amount_charged: lead.quoted_price ?? null,
      })
      .select("id")
      .single();

    if (visitErr) {
      console.error("[convert-and-book] Visit creation failed:", visitErr);
      return NextResponse.json({ error: "Failed to create visit" }, { status: 500 });
    }

    const { error: leadErr } = await db
      .from("leads")
      .update({
        status: "booked",
        booking_date: scheduled_date,
        booking_time: scheduled_time_slot || null,
        booked_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    // The customer and visit exist by now, so include their ids: retrying
    // would schedule a second visit.
    if (leadErr) {
      console.error("[convert-and-book] Lead update failed:", leadErr);
      return NextResponse.json(
        {
          error: "Visit was scheduled, but the lead could not be marked booked",
          customer_id: customerId,
          visit_id: visit.id,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      customer_id: customerId,
      visit_id: visit.id,
      status: "booked",
    });
  } catch (err) {
    console.error("[convert-and-book] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
