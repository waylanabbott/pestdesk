import { NextRequest } from "next/server";
import { bookSlot } from "@/lib/google-calendar";
import { createServiceClient } from "@/lib/supabase/server";

interface BookRequest {
  company_id: string;
  slot: { start: string; end: string };
  lead_details: {
    name: string;
    phone?: string;
    email?: string;
    address: string;
    service: string;
    pest_type?: string;
    notes?: string;
  };
}

export async function POST(request: NextRequest) {
  let body: BookRequest;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { company_id, slot, lead_details } = body;

  if (!company_id || !slot?.start || !slot?.end || !lead_details?.name || !lead_details?.address) {
    return Response.json(
      { error: "company_id, slot (start/end), and lead_details (name, address) are required" },
      { status: 400 }
    );
  }

  try {
    // Book the calendar event
    const eventId = await bookSlot(company_id, slot, {
      name: lead_details.name,
      phone: lead_details.phone,
      address: lead_details.address,
      service: lead_details.service,
    });

    if (!eventId) {
      return Response.json(
        { error: "Failed to create calendar event — calendar may not be connected" },
        { status: 502 }
      );
    }

    // Create the appointment record in DB
    const supabase = createServiceClient();
    const { data: appointment, error } = await supabase
      .from("appointments")
      .insert({
        company_id,
        google_event_id: eventId,
        customer_name: lead_details.name,
        customer_phone: lead_details.phone ?? null,
        customer_email: lead_details.email ?? null,
        address: lead_details.address,
        service: lead_details.service,
        pest_type: lead_details.pest_type ?? null,
        notes: lead_details.notes ?? null,
        scheduled_start: slot.start,
        scheduled_end: slot.end,
        status: "confirmed",
      })
      .select()
      .single();

    if (error) {
      console.error("Failed to save appointment record:", error);
      // The calendar event was created successfully, so we still return a
      // partial success rather than a 500 — the event exists on Google.
      return Response.json({
        success: true,
        warning: "Calendar event created but DB record failed to save",
        event_id: eventId,
        scheduled_start: slot.start,
        scheduled_end: slot.end,
      });
    }

    return Response.json({
      success: true,
      appointment: {
        id: appointment.id,
        event_id: eventId,
        scheduled_start: slot.start,
        scheduled_end: slot.end,
        status: appointment.status,
      },
    });
  } catch (err) {
    console.error("Booking error:", err);
    return Response.json(
      { error: "Internal error while booking appointment" },
      { status: 500 }
    );
  }
}
