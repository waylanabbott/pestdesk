import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthedCompanyId } from "@/lib/api-auth";

type Db = ReturnType<typeof createServiceClient>;
interface ConvertVisit {
  id: string;
  scheduled_date: string;
}

// The visit a previous convert created. Visits carry no lead id, so this is
// the customer's open visit on the lead's booking date, else their earliest.
async function findConvertVisit(
  db: Db,
  customerId: string,
  bookingDate: string | null
): Promise<ConvertVisit | null> {
  const { data, error } = await db
    .from("service_visits")
    .select("id, scheduled_date")
    .eq("customer_id", customerId)
    .not("status", "in", '("cancelled","no_show")')
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data.find((v) => v.scheduled_date === bookingDate) ?? data[0] ?? null;
}

function alreadyConverted(customerId: string, visit: ConvertVisit) {
  return NextResponse.json({
    customer_id: customerId,
    visit_id: visit.id,
    scheduled_date: visit.scheduled_date,
    status: "booked",
    already_converted: true,
  });
}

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

    // Already converted: hand back the customer and visit from the first run.
    if (existingByLead) {
      const prior = await findConvertVisit(db, existingByLead.id, lead.booking_date);
      if (prior) return alreadyConverted(existingByLead.id, prior);
    }

    // Claim the lead before creating anything. Only one request can move it
    // off the updated_at it read, so a double click cannot schedule twice.
    const now = new Date().toISOString();
    const previous = {
      status: lead.status,
      booking_date: lead.booking_date,
      booking_time: lead.booking_time,
      booked_at: lead.booked_at,
    };
    const claim = db
      .from("leads")
      .update({
        status: "booked",
        booking_date: scheduled_date,
        booking_time: scheduled_time_slot || null,
        booked_at: now,
        updated_at: now,
      })
      .eq("id", id);
    const { data: claimed, error: claimErr } = await (lead.updated_at
      ? claim.eq("updated_at", lead.updated_at)
      : claim.is("updated_at", null)
    ).select("id");

    if (claimErr) {
      console.error("[convert-and-book] Lead update failed:", claimErr);
      return NextResponse.json({ error: "Failed to convert lead" }, { status: 500 });
    }
    if (claimed.length === 0) {
      // The request that won may have created the customer since the read above.
      const { data: customer } = await db
        .from("customers")
        .select("id")
        .eq("company_id", auth.companyId)
        .eq("lead_id", id)
        .maybeSingle();
      const prior = customer ? await findConvertVisit(db, customer.id, scheduled_date) : null;
      if (customer && prior) return alreadyConverted(customer.id, prior);
      return NextResponse.json(
        { error: "This lead is already being converted. Refresh to see it." },
        { status: 409 }
      );
    }

    const releaseClaim = async () => {
      const { error } = await db
        .from("leads")
        .update({ ...previous, updated_at: new Date().toISOString() })
        .eq("id", id);
      if (error) console.error("[convert-and-book] Restoring the lead failed:", error);
    };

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
          await releaseClaim();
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
          await releaseClaim();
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
      await releaseClaim();
      return NextResponse.json({ error: "Failed to create visit" }, { status: 500 });
    }

    return NextResponse.json({
      customer_id: customerId,
      visit_id: visit.id,
      scheduled_date,
      status: "booked",
    });
  } catch (err) {
    console.error("[convert-and-book] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
