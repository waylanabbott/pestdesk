import { NextRequest } from "next/server";
import { bookSlot } from "@/lib/google-calendar";
import { createServiceClient } from "@/lib/supabase/server";
import { rateLimitAsync, getIp } from "@/lib/rate-limit";

interface BookRequest {
  company_id: string;
  lead_id: string;
  slot: { start: string; end: string };
  lead_details: {
    name: string;
    phone?: string;
    address: string;
    service: string;
    service_id?: string;
  };
}

export async function POST(request: NextRequest) {
  const { limited } = await rateLimitAsync("book", getIp(request), 10, 60 * 60 * 1000);
  if (limited) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }

  let body: BookRequest;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { company_id, lead_id, slot, lead_details } = body;

  if (!company_id || !lead_id || !slot?.start || !slot?.end || !lead_details?.name || !lead_details?.address) {
    return Response.json(
      { error: "company_id, lead_id, slot (start/end), and lead_details (name, address) are required" },
      { status: 400 }
    );
  }

  try {
    const supabase = createServiceClient();

    const { data: lead } = await supabase
      .from("leads")
      .select("id")
      .eq("id", lead_id)
      .eq("company_id", company_id)
      .single();

    if (!lead) {
      return Response.json({ error: "Invalid lead" }, { status: 403 });
    }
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

    const durationMs = new Date(slot.end).getTime() - new Date(slot.start).getTime();
    const durationMinutes = Math.round(durationMs / 60000);

    const { data: appointment, error } = await supabase
      .from("appointments")
      .insert({
        company_id,
        lead_id,
        service_id: lead_details.service_id ?? null,
        scheduled_at: slot.start,
        duration_minutes: durationMinutes || 60,
        address: lead_details.address,
        calendar_event_id: eventId,
        status: "confirmed",
      })
      .select()
      .single();

    if (error) {
      console.error("Failed to save appointment record:", error);
      return Response.json({
        success: true,
        warning: "Calendar event created but DB record failed to save",
        event_id: eventId,
        scheduled_at: slot.start,
      });
    }

    return Response.json({
      success: true,
      appointment: {
        id: appointment.id,
        event_id: eventId,
        scheduled_at: appointment.scheduled_at,
        duration_minutes: appointment.duration_minutes,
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
