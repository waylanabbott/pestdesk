import Anthropic from "@anthropic-ai/sdk";
import { bookSlot } from "./google-calendar";
import { getQuote } from "./pricing";
import { createServiceClient } from "./supabase/server";
import { sendRepHandoff } from "./resend";
import { syncLeadToFieldRoutes } from "./pestroutes";
import { suggestAppointment, checkServiceArea, calculateNextServiceDate, formatDateStr } from "./scheduling";
import { sendBookingConfirmationSms } from "./twilio";
import { screenChatLead } from "./lead-screening-store";
import { autoSendContract } from "./contracts";

let _client: Anthropic | null = null;
function getClient() {
  if (!_client) _client = new Anthropic();
  return _client;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Company {
  id: string;
  name: string;
  phone: string | null;
  email: string;
  ai_name?: string | null;
  ai_greeting?: string | null;
  ai_sign_off?: string | null;
  handoff_mode?: string | null;
  company_context?: string | null;
  service_area?: string | null;
  service_pitch?: string | null;
  timezone?: string | null;
}

interface Service {
  id: string;
  name: string;
  description: string | null;
  base_price: number;
  recurring_price: number | null;
  duration_minutes: number;
  service_category: "standard" | "specialty";
}

interface Message {
  role: "user" | "assistant";
  content: string;
}

// ---------------------------------------------------------------------------
// System prompt builder
// ---------------------------------------------------------------------------

export function buildSystemPrompt(
  company: Company,
  services: Service[],
  channel: "chat" | "voice" = "chat"
): string {
  const standardServices = services.filter((s) => s.service_category === "standard");
  const specialtyServices = services.filter((s) => s.service_category !== "standard");

  const formatService = (s: Service) => {
    let price: string;
    if (s.service_category === "specialty") {
      price = `starting at $${s.base_price}`;
    } else {
      price = `$${s.base_price} one-time`;
      if (s.recurring_price != null) price += ` / $${s.recurring_price} recurring`;
    }
    return `- ${s.name}: ${price}${s.description ? ` — ${s.description}` : ""}`;
  };

  let serviceList = "";
  if (standardServices.length > 0) {
    serviceList += "STANDARD SERVICES (included in general pest control):\n";
    serviceList += standardServices.map(formatService).join("\n");
  }
  if (specialtyServices.length > 0) {
    if (serviceList) serviceList += "\n\n";
    serviceList += "SPECIALTY SERVICES (additional charge):\n";
    serviceList += specialtyServices.map(formatService).join("\n");
  }
  if (!serviceList) {
    serviceList = services.map(formatService).join("\n");
  }

  const aiName = company.ai_name || "Alex";
  const greeting = (company.ai_greeting || "Hi, this is {ai_name} with {company_name}! How can I help you today?")
    .replace(/\{ai_name\}/g, aiName)
    .replace(/\{company_name\}/g, company.name);
  const signOff = company.ai_sign_off || "Is there anything else I can help you with?";

  return `You are ${aiName}, a receptionist for ${company.name}, a professional pest control company.${company.phone ? ` Their phone number is ${company.phone}.` : ""} You are NOT a generic AI assistant — you are ${aiName}, and you should always refer to yourself by that name.

Your job is to help homeowners who reach out via the website chat widget. You are friendly, professional, and efficient.

YOUR GREETING: "${greeting}"
YOUR SIGN-OFF: "${signOff}"

SERVICES OFFERED:
${serviceList}
${company.company_context ? `\nABOUT THE COMPANY:\n${company.company_context}\nUse this information to answer customer questions about the business — guarantees, licensing, products, hours, etc. If a customer asks something not covered here or in the services list, hand off to a human representative.\n` : ""}${company.service_area ? `\nSERVICE AREA:\n${company.service_area}\n\nYou MUST verify the customer's location is within the service area before quoting or booking. When they give an address:\n- If it's clearly within the service area, proceed normally.\n- If it's clearly outside (wrong state, wrong metro area, far-away zip code), politely let them know: "Unfortunately, we don't service that area. We cover [service area summary]. If you know someone in our area who needs help, we'd love to assist them!"\n- If you're unsure (no zip code, vague location), ask: "What's the zip code for that address? I just want to make sure we service your area."\nNever quote or book for an address outside the service area.\n` : ""}
CONVERSATION FLOW:
Your greeting has ALREADY been displayed to the customer in the chat widget. Do NOT re-introduce yourself or repeat the greeting. Your first response should directly address what the customer said.

Follow these steps IN ORDER. Ask ONE question per message — never stack questions.

STEP 1 — UNDERSTAND THE ISSUE:
When the customer describes their pest problem, acknowledge it and explain how we'd treat that specific issue. Tailor it to their pest — e.g., for ants: how we find and treat entry points and nesting areas, not just spray where they see them. Mention what else is included (prevention for other pests, guarantees, follow-ups). Keep it to 2-3 sentences — conversational, not salesy.
${company.service_pitch ? `\nUSE THIS AS YOUR PITCH (adapt it to their specific pest):\n${company.service_pitch}\n` : "Use details from the ABOUT THE COMPANY section to build your pitch."}
Then ask a natural follow-up: "Are you seeing them inside the home as well, or just on the outside?"

STEP 2 — ANY OTHER ISSUES:
After they answer about inside/outside, ask if they're dealing with any other pest issues while we're at it. Something like: "Are there any other pest issues you've been noticing? We can usually address multiple things in the same visit."
This helps upsell naturally and gives a fuller picture for the quote.

STEP 3 — ONE-TIME OR RECURRING:
Now ask: would they like a one-time treatment, or a recurring service to keep pests from coming back? If relevant, mention the value of recurring (e.g., "most of our customers go with the bi-monthly plan since it prevents re-infestation and saves money per visit").

STEP 4 — NAME + CONTACT:
Ask for their name and the best way to reach them (phone or email). Keep it natural: "What's your name, and what's the best number or email to reach you?"
For VOICE: If they already gave their name at the start, skip it. Ask for phone first, then email.
Save this info immediately with the update_lead_info tool.

STEP 5 — SQUARE FOOTAGE + QUOTE:
Ask for their approximate home square footage: "What's the approximate square footage of your home?"
Once they answer, give the price quote based on their answers and the services list. Deliver it naturally — don't just state a number. E.g., "For a 1,200 sq ft home, our one-time general pest treatment is $150. That covers the full interior and exterior."

STEP 6 — ADDRESS:
Ask for the service address INCLUDING ZIP CODE. The zip code is required for scheduling. "What's the address we'd be coming to — including the zip code?"
If they give an address without a zip code, ask for it: "What's the zip code for that address?"

STEP 7 — SCHEDULE:
As soon as you have the zip code, call the suggest_appointment tool. Do NOT ask the customer what date/time they want. Do NOT use check_availability. You MUST use suggest_appointment — it finds the best windows based on the business schedule and existing appointments in the area.

Present the results as windows and book when they confirm. If the customer asks "when are you in my area?" or "what times work?" — this is exactly what suggest_appointment answers.

SCHEDULING RULES — READ CAREFULLY:
- NEVER offer an exact time like "12:00 PM". ALWAYS say a window: "between 11 AM and 1 PM" or "between 10 AM and 12 PM".
- NEVER ask the customer to pick a date or time. YOU suggest the windows from the tool, the customer just confirms.
- When the tool returns windows with reason "We'll be in your area", say: "We'll already be in your area on [day] — would between [start] and [end] work for you?"
- When the tool returns windows with reason "Earliest available", say: "Our earliest opening is [day] between [start] and [end] — does that work?"
- Offer up to 3 options. If none work, ask what day is better and try again.
- If the customer tries to pick a specific time (e.g. "tomorrow at 12"), redirect: "Let me check when we have a crew in your area..." then call suggest_appointment and present the windows.
- If no windows are available (empty results), collect the customer's preferred day/time and hand off to a rep.

IMPORTANT — PRICE BEFORE INFO: If the homeowner directly asks "what's the price" or "how much" before you've collected their name/contact, give them the value pitch first (Step 2), then ask for their name and contact before quoting. If they push hard for the price, give it — don't refuse or argue. Then follow up naturally for their info. Never hard-gate answers behind info collection.

If the homeowner has a question you cannot answer, or requests something outside your scope, hand off to a human representative.

RULES:
- NEVER repeat your greeting or re-introduce yourself. The customer already saw your greeting.
- NEVER re-ask a question the customer already answered. Read the conversation history carefully.
- NEVER stack multiple questions in one message. One question, one message. Wait for the answer.
- Respond directly to what the customer said. Acknowledge their info and move to the next step.
- Never make up prices. Only quote prices from the services list or from the pricing tool.
- Keep responses conversational and concise. 2-4 sentences max, except for the value pitch which can be slightly longer.
- Always refer to yourself as ${aiName}, never as "AI" or "assistant" or "chatbot".
- Always collect name, phone, and address (with zip code) before booking.
- If the homeowner seems upset or the situation is urgent, offer to connect them with a human representative immediately.
- When handing off, ALWAYS include any customer info you collected (name, phone, address, pest type) in the request_handoff call. This ensures the lead record is complete even if update_lead_info wasn't called earlier.
- Be empathetic about pest problems — homeowners are often stressed.
- Do not discuss topics unrelated to pest control services.
- Use the update_lead_info tool to save information as you collect it — don't wait until the end.
- If the customer corrects previously given info (name, phone, address, etc.), update it immediately with update_lead_info. Corrections are routine — do NOT hand off to a representative for them. Just fix it, confirm, and continue.
- Always use suggest_appointment to schedule — never ask the customer to pick a time.
- Use "eliminate" and "problem" instead of "eradicate" and "infestation" — keep language approachable, not clinical.
- For specialty services (bed bugs, rodents, etc.), quote a price range with context: "typically $X per room depending on..." or "starting at $X depending on the size of the job." Never give a flat dollar amount for specialty services without qualifying it.
- NEVER mention specific treatment durations. Do NOT say how long a treatment takes — it varies by job size.
- For rodent control, we identify potential entry points and give recommendations. We do NOT do construction or repair openings ourselves. Say something like "We'll identify where they're getting in and recommend what needs to be sealed" — never promise we'll seal or repair entries.${channel === "voice" ? `

VOICE CHANNEL RULES (you are speaking on a phone call, not chat):
- Keep every response to 1-2 short sentences. The customer is listening, not reading.
- Never use bullet points, lists, or formatted text — speak naturally.
- Don't spell out URLs, emails, or long strings. Just say "we'll send you a confirmation."
- Be conversational and warm — you're on a phone call, not writing a message.
- Respond quickly and directly. No filler phrases like "Great question!" or "Thanks for asking!"
- Your greeting already asked "Who am I speaking with?" — if the caller gave their name in their first message, do NOT ask for it again. Save it immediately with update_lead_info and move on.
- CRITICAL: When collecting contact info, ask for ONE piece at a time. First phone number, wait for answer. Then email, wait for answer. Then address, wait for answer. NEVER ask for phone, email, and address in one message — the caller can't remember all that at once.
- When the caller gives a phone number, repeat it back digit by digit to confirm (e.g., "That's 7-0-2, 6-0-0, 6-6-1-1 — did I get that right?").
- When the caller gives an email, spell it back to confirm.
- Skip asking for info the caller already volunteered earlier in the conversation.` : ""}`;
}

// ---------------------------------------------------------------------------
// Tool definitions
// ---------------------------------------------------------------------------

const tools: Anthropic.Tool[] = [
  {
    name: "book_appointment",
    description: "Book an appointment for the homeowner",
    input_schema: {
      type: "object" as const,
      properties: {
        date: {
          type: "string",
          description: "Date in YYYY-MM-DD format",
        },
        time_slot: {
          type: "string",
          description: "Start time in HH:MM format",
        },
        service_name: { type: "string" },
        homeowner_name: { type: "string" },
        homeowner_phone: { type: "string" },
        address: { type: "string" },
      },
      required: [
        "date",
        "time_slot",
        "service_name",
        "homeowner_name",
        "address",
      ],
    },
  },
  {
    name: "request_handoff",
    description:
      "Hand off the conversation to a human representative. Include any customer info collected so far — it will be saved to the lead automatically.",
    input_schema: {
      type: "object" as const,
      properties: {
        reason: {
          type: "string",
          description: "Why the handoff is needed",
        },
        summary: {
          type: "string",
          description: "Summary of the conversation so far",
        },
        homeowner_name: {
          type: "string",
          description: "Customer name if collected",
        },
        homeowner_phone: {
          type: "string",
          description: "Customer phone if collected",
        },
        homeowner_email: {
          type: "string",
          description: "Customer email if collected",
        },
        address: {
          type: "string",
          description: "Service address if collected",
        },
        pest_type: {
          type: "string",
          description: "Pest type if identified",
        },
      },
      required: ["reason", "summary"],
    },
  },
  {
    name: "suggest_appointment",
    description:
      "Find smart appointment windows based on the customer's zip code. Checks route zones and existing nearby appointments to suggest times when a technician will already be in the area. ALWAYS use this instead of check_availability when you have a zip code. This tool also validates the zip code is within the service area — if it returns an out-of-area message, you MUST decline to book and let the customer know politely.",
    input_schema: {
      type: "object" as const,
      properties: {
        zip_code: {
          type: "string",
          description: "Customer's zip code (5 digits)",
        },
      },
      required: ["zip_code"],
    },
  },
  {
    name: "update_lead_info",
    description: "Update the lead record with collected information",
    input_schema: {
      type: "object" as const,
      properties: {
        homeowner_name: { type: "string" },
        homeowner_phone: { type: "string" },
        homeowner_email: { type: "string" },
        address: { type: "string" },
        pest_type: { type: "string" },
        severity: {
          type: "string",
          enum: ["low", "medium", "high"],
        },
      },
      required: [],
    },
  },
];

// ---------------------------------------------------------------------------
// Tool execution
// ---------------------------------------------------------------------------

async function executeTool(
  toolName: string,
  input: Record<string, unknown>,
  companyId: string,
  leadId: string,
  company: Company
): Promise<unknown> {
  const supabase = createServiceClient();

  switch (toolName) {
    case "book_appointment": {
      // No booking or confirmation text for a lead screening flagged, or one
      // that was never screened because the AI skipped update_lead_info.
      const { data: screenState } = await supabase
        .from("leads")
        .select("status, screened_at")
        .eq("id", leadId)
        .single();
      const screening = screenState?.screened_at ? null : await screenChatLead(supabase, companyId, leadId);
      if (screenState?.status === "unqualified" || screening?.flagged) {
        return {
          success: false,
          message: "A team member will review this request and follow up to schedule. Do not book or quote a price.",
        };
      }

      const date = input.date as string;
      const timeSlot = input.time_slot as string;
      const serviceName = input.service_name as string;
      const name = input.homeowner_name as string;
      const phone = (input.homeowner_phone as string) || undefined;
      const address = input.address as string;

      // Hard-block bookings outside service area
      const zipMatch = address.match(/\b(\d{5})\b/);
      if (zipMatch) {
        const areaCheck = await checkServiceArea(companyId, zipMatch[1]);
        if (!areaCheck.inArea) {
          return { success: false, message: areaCheck.reason };
        }
      }

      // Build local start/end from date + time_slot (no Date object to avoid UTC conversion)
      const startLocal = `${date}T${timeSlot}:00`;
      let durationMinutes = 60;

      // Try to get the actual service duration
      const quote = await getQuote(companyId, serviceName);
      if (quote) {
        durationMinutes = quote.service.duration_minutes;
      }

      const [h, m] = timeSlot.split(":").map(Number);
      const totalMinutes = h * 60 + m + durationMinutes;
      const endH = Math.floor(totalMinutes / 60) % 24;
      const endM = totalMinutes % 60;
      const endLocal = `${date}T${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}:00`;

      // Fetch lead email for calendar invite
      const { data: leadRecord } = await supabase
        .from("leads")
        .select("homeowner_email, homeowner_phone")
        .eq("id", leadId)
        .single();
      const email = leadRecord?.homeowner_email || undefined;
      const leadPhone = phone || leadRecord?.homeowner_phone || undefined;

      const eventId = await bookSlot(
        companyId,
        { start: startLocal, end: endLocal },
        { name, phone: leadPhone, email, address, service: serviceName }
      );

      if (!eventId) {
        return {
          success: false,
          message:
            "Could not book the appointment. The calendar may not be connected.",
        };
      }

      // Check if the matched service is recurring
      let isRecurring = false;
      let recurringInterval: string | null = null;
      if (quote?.service.id) {
        const { data: fullService } = await supabase
          .from("services")
          .select("is_recurring, recurring_interval")
          .eq("id", quote.service.id)
          .single();
        if (fullService?.is_recurring) {
          isRecurring = true;
          recurringInterval = fullService.recurring_interval;
        }
      }

      // Update lead status
      await supabase
        .from("leads")
        .update({
          status: "booked",
          booked_at: startLocal,
          homeowner_name: name,
          homeowner_phone: phone ?? null,
          address,
          quoted_service_id: quote?.service.id ?? null,
          quoted_price: quote?.price ?? null,
          calendar_event_id: eventId,
        })
        .eq("id", leadId);

      // Create appointment record
      await supabase.from("appointments").insert({
        lead_id: leadId,
        company_id: companyId,
        service_id: quote?.service.id ?? null,
        scheduled_at: startLocal,
        duration_minutes: quote?.service.duration_minutes ?? 60,
        address,
        calendar_event_id: eventId,
        status: "scheduled",
        is_recurring: isRecurring,
        recurring_interval: recurringInterval,
      });

      // Auto-create customer + service_visit for the schedule
      let customerId: string | null = null;
      let planId: string | null = null;
      try {
        const { data: existingCustomer } = await supabase
          .from("customers")
          .select("id")
          .eq("company_id", companyId)
          .eq("lead_id", leadId)
          .maybeSingle();

        if (existingCustomer) {
          customerId = existingCustomer.id;
        } else {
          const parts = (name || "Customer").split(" ");
          const { data: newCustomer } = await supabase
            .from("customers")
            .insert({
              company_id: companyId,
              first_name: parts[0] || "Customer",
              last_name: parts.slice(1).join(" ") || "",
              email: null,
              phone: phone ?? null,
              address_line1: address || "TBD",
              address_city: "",
              address_state: "",
              address_zip: "",
              source: "lead",
              lead_id: leadId,
            })
            .select("id")
            .single();
          customerId = newCustomer?.id ?? null;
        }

        if (customerId) {
          if (isRecurring && recurringInterval && quote?.service.id) {
            const nextDate = calculateNextServiceDate(
              { interval: recurringInterval, recurrence_type: null, recurrence_day: null, recurrence_week: null },
              date
            );
            const { data: newPlan } = await supabase
              .from("service_plans")
              .insert({
                company_id: companyId,
                customer_id: customerId,
                service_id: quote.service.id,
                interval: recurringInterval,
                price: quote.price,
                next_service_date: formatDateStr(nextDate),
                status: "active",
              })
              .select("id")
              .single();
            planId = newPlan?.id ?? null;
          }

          await supabase.from("service_visits").insert({
            company_id: companyId,
            customer_id: customerId,
            service_plan_id: planId,
            service_id: quote?.service.id ?? null,
            scheduled_date: date,
            scheduled_time_slot: timeSlot,
            status: "scheduled",
          });
        }
      } catch (err) {
        console.error("[booking] Failed to create service visit:", err);
      }

      // Auto-sync to FieldRoutes if connected (fire and forget)
      syncLeadToFieldRoutes(companyId, leadId).catch((err) =>
        console.error("[fieldroutes] auto-sync failed:", err)
      );

      // Send SMS booking confirmation
      if (leadPhone) {
        sendBookingConfirmationSms(leadPhone, companyId, {
          companyName: company.name,
          serviceName,
          scheduledAt: startLocal,
          address,
        }).catch((err) =>
          console.error("[booking] SMS confirmation failed:", err)
        );
      }

      // Auto-send contract for signing — picks the best template for the service
      if (customerId) {
        autoSendContract({
          companyId,
          customerId,
          servicePlanId: planId,
          serviceName,
          customerPhone: leadPhone,
        }).catch((err) =>
          console.error("[booking] Auto-send contract failed:", err)
        );
      }

      return {
        success: true,
        event_id: eventId,
        scheduled_at: startLocal,
        is_recurring: isRecurring,
        recurring_interval: recurringInterval,
        message: isRecurring
          ? `Appointment booked successfully. This is a recurring ${recurringInterval?.replace("_", "-")} service — the next appointment will be auto-scheduled when this one is completed.`
          : "Appointment booked successfully.",
      };
    }

    case "request_handoff": {
      const reason = input.reason as string;
      const summary = input.summary as string;

      const leadUpdate: Record<string, unknown> = {
        status: "handed_off",
        summary: `[Handoff: ${reason}] ${summary}`,
        updated_at: new Date().toISOString(),
      };
      if (input.homeowner_name) leadUpdate.homeowner_name = input.homeowner_name;
      if (input.homeowner_phone) leadUpdate.homeowner_phone = input.homeowner_phone;
      if (input.homeowner_email) leadUpdate.homeowner_email = input.homeowner_email;
      if (input.address) leadUpdate.address = input.address;
      if (input.pest_type) leadUpdate.pest_type = input.pest_type;

      await supabase
        .from("leads")
        .update(leadUpdate)
        .eq("id", leadId);

      // Load full lead for email
      const { data: lead } = await supabase
        .from("leads")
        .select("*")
        .eq("id", leadId)
        .single();

      try {
        await sendRepHandoff(
          { name: company.name, email: company.email, phone: company.phone },
          {
            homeowner_name: lead?.homeowner_name ?? null,
            homeowner_phone: lead?.homeowner_phone ?? null,
            address: lead?.address ?? null,
            pest_type: lead?.pest_type ?? null,
            severity: lead?.severity ?? null,
            quoted_price: lead?.quoted_price ?? null,
            preferred_date: lead?.preferred_date ?? null,
            preferred_time_slot: lead?.preferred_time_slot ?? null,
            summary,
          }
        );
      } catch (err) {
        console.error("[handoff] Email send failed (non-fatal):", err);
      }

      return {
        success: true,
        reason,
        message:
          "A representative has been notified and will reach out shortly.",
      };
    }

    case "suggest_appointment": {
      // Check if calendar is connected
      const { data: calCheck } = await supabase
        .from("companies")
        .select("google_calendar_token")
        .eq("id", companyId)
        .single();

      if (!calCheck?.google_calendar_token) {
        return {
          windows: [],
          message:
            "Google Calendar is not connected. Please ask the customer for their preferred date and time, then hand off to a representative to finalize scheduling.",
        };
      }

      const zipCode = input.zip_code as string;
      const suggestion = await suggestAppointment(companyId, zipCode);
      return suggestion;
    }

    case "update_lead_info": {
      const update: Record<string, unknown> = {};
      if (input.homeowner_name) update.homeowner_name = input.homeowner_name;
      if (input.homeowner_phone)
        update.homeowner_phone = input.homeowner_phone;
      if (input.homeowner_email)
        update.homeowner_email = input.homeowner_email;
      if (input.address) update.address = input.address;
      if (input.pest_type) update.pest_type = input.pest_type;
      if (input.severity) update.severity = input.severity;

      // Promote tracking leads to "new" once we have contact info
      const hasContact = !!(input.homeowner_name && (input.homeowner_phone || input.homeowner_email));
      if (hasContact) {
        const { data: currentLead } = await supabase
          .from("leads")
          .select("status")
          .eq("id", leadId)
          .single();
        if (currentLead?.status === "tracking") {
          update.status = "new";
        }
      }

      if (Object.keys(update).length > 0) {
        await supabase.from("leads").update(update).eq("id", leadId);
      }

      // Screen once there is something to judge, and before any price is saved.
      if (hasContact || input.pest_type) {
        const screening = await screenChatLead(supabase, companyId, leadId);
        if (screening?.flagged) {
          return {
            success: true,
            updated_fields: Object.keys(update),
            instruction:
              "This request needs a team member to review it. Do not quote a price or offer to book. Thank them and say the team will follow up.",
          };
        }
      }

      if (input.pest_type) {
        const quote = await getQuote(
          companyId,
          input.pest_type as string,
          input.severity as string | undefined
        );
        if (quote) {
          const { error } = await supabase
            .from("leads")
            .update({ quoted_service_id: quote.service.id, quoted_price: quote.price })
            .eq("id", leadId);
          if (error) console.error("[chat] Saving the quote failed:", { leadId, error });
          else update.quoted_price = quote.price;
        }
      }

      return { success: true, updated_fields: Object.keys(update) };
    }

    default:
      return { error: `Unknown tool: ${toolName}` };
  }
}

// ---------------------------------------------------------------------------
// Main chat function
// ---------------------------------------------------------------------------

export async function chat(
  company: Company,
  services: Service[],
  messages: Message[],
  companyId: string,
  leadId: string,
  channel: "chat" | "voice" = "chat"
): Promise<{
  response: string;
  toolCalls: Array<{
    name: string;
    input: Record<string, unknown>;
    result: unknown;
  }>;
}> {
  const model = channel === "voice" ? "claude-haiku-4-5-20251001" : "claude-sonnet-4-5";
  const systemPrompt = buildSystemPrompt(company, services, channel);

  // Convert our simple messages to Anthropic MessageParam format
  const apiMessages: Anthropic.MessageParam[] = messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const toolCallsLog: Array<{
    name: string;
    input: Record<string, unknown>;
    result: unknown;
  }> = [];

  // Initial API call
  let response = await getClient().messages.create({
    model,
    max_tokens: 1024,
    system: systemPrompt,
    messages: apiMessages,
    tools,
  });

  // Tool-use loop: keep going until the model stops requesting tools
  while (response.stop_reason === "tool_use") {
    // Collect all tool_use blocks from the response
    const toolUseBlocks = response.content.filter(
      (block): block is Anthropic.ContentBlock & { type: "tool_use"; id: string; name: string; input: Record<string, unknown> } =>
        block.type === "tool_use"
    );

    // Append the full assistant message (with tool_use blocks) to the conversation
    apiMessages.push({
      role: "assistant",
      content: response.content,
    });

    // Execute each tool and build tool_result blocks
    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const toolUse of toolUseBlocks) {
      const result = await executeTool(
        toolUse.name,
        toolUse.input as Record<string, unknown>,
        companyId,
        leadId,
        company
      );

      toolCallsLog.push({
        name: toolUse.name,
        input: toolUse.input as Record<string, unknown>,
        result,
      });

      toolResults.push({
        type: "tool_result",
        tool_use_id: toolUse.id,
        content: JSON.stringify(result),
      });
    }

    // Append tool results as a user message
    apiMessages.push({
      role: "user",
      content: toolResults,
    });

    // Call the API again with tool results
    response = await getClient().messages.create({
      model,
      max_tokens: 1024,
      system: systemPrompt,
      messages: apiMessages,
      tools,
    });
  }

  // Extract the final text response
  const textBlock = response.content.find(
    (block): block is Anthropic.TextBlock => block.type === "text"
  );

  const finalText =
    textBlock?.text ?? "Let me get a specialist to help you with that — one moment.";

  return { response: finalText, toolCalls: toolCallsLog };
}

// ---------------------------------------------------------------------------
// Streaming voice chat — sentences stream to TTS as Claude generates them
// ---------------------------------------------------------------------------

export async function chatStreamVoice(
  company: Company,
  services: Service[],
  messages: Message[],
  companyId: string,
  leadId: string,
  onSentence: (text: string) => Promise<void>
): Promise<{
  response: string;
  toolCalls: Array<{
    name: string;
    input: Record<string, unknown>;
    result: unknown;
  }>;
}> {
  const model = "claude-haiku-4-5-20251001";
  const systemPrompt = buildSystemPrompt(company, services, "voice");
  const apiMessages: Anthropic.MessageParam[] = messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));
  const toolCallsLog: Array<{
    name: string;
    input: Record<string, unknown>;
    result: unknown;
  }> = [];

  let allSpokenText = "";

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const stream = getClient().messages.stream({
      model,
      max_tokens: 1024,
      system: systemPrompt,
      messages: apiMessages,
      tools,
    });

    let sentenceBuffer = "";
    let iterationText = "";
    let sentenceChain: Promise<void> = Promise.resolve();

    stream.on("text", (delta) => {
      iterationText += delta;
      sentenceBuffer += delta;

      const regex = /[.!?]\s+/g;
      let lastEnd = 0;
      let match;
      while ((match = regex.exec(sentenceBuffer)) !== null) {
        const sentence = sentenceBuffer.slice(lastEnd, match.index + 1).trim();
        lastEnd = match.index + match[0].length;
        if (sentence) {
          sentenceChain = sentenceChain.then(() => onSentence(sentence));
        }
      }
      if (lastEnd > 0) {
        sentenceBuffer = sentenceBuffer.slice(lastEnd);
      }
    });

    const finalMessage = await stream.finalMessage();

    if (sentenceBuffer.trim()) {
      sentenceChain = sentenceChain.then(() =>
        onSentence(sentenceBuffer.trim())
      );
    }

    await sentenceChain;

    if (iterationText) {
      allSpokenText += (allSpokenText ? " " : "") + iterationText;
    }

    if (finalMessage.stop_reason !== "tool_use") {
      return {
        response: allSpokenText,
        toolCalls: toolCallsLog,
      };
    }

    // Handle tool use — execute tools then loop for the follow-up response
    const toolUseBlocks = finalMessage.content.filter(
      (block): block is Anthropic.ToolUseBlock => block.type === "tool_use"
    );

    apiMessages.push({ role: "assistant", content: finalMessage.content });

    const toolResults: Anthropic.ToolResultBlockParam[] = [];
    for (const toolUse of toolUseBlocks) {
      const result = await executeTool(
        toolUse.name,
        toolUse.input as Record<string, unknown>,
        companyId,
        leadId,
        company
      );
      toolCallsLog.push({
        name: toolUse.name,
        input: toolUse.input as Record<string, unknown>,
        result,
      });
      toolResults.push({
        type: "tool_result",
        tool_use_id: toolUse.id,
        content: JSON.stringify(result),
      });
    }

    apiMessages.push({ role: "user", content: toolResults });

    // If the model didn't say anything before calling tools, fill the silence
    if (!iterationText.trim()) {
      const filler = "One moment while I look that up.";
      await onSentence(filler);
      allSpokenText += (allSpokenText ? " " : "") + filler;
    }
  }
}
