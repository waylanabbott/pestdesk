import Anthropic from "@anthropic-ai/sdk";
import { getAvailableSlots, bookSlot } from "./google-calendar";
import { getQuote } from "./pricing";
import { createServiceClient } from "./supabase/server";
import { sendRepHandoff } from "./resend";
import { syncLeadToFieldRoutes } from "./pestroutes";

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
  services: Service[]
): string {
  const standardServices = services.filter((s) => s.service_category === "standard");
  const specialtyServices = services.filter((s) => s.service_category !== "standard");

  const formatService = (s: Service) => {
    let price = `$${s.base_price} one-time`;
    if (s.recurring_price != null) price += ` / $${s.recurring_price} recurring`;
    return `- ${s.name}: ${price}${s.description ? ` — ${s.description}` : ""} (${s.duration_minutes} min)`;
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
CONVERSATION STEPS:
1. Greet the homeowner using your greeting above.
2. Once they describe their pest issue, ask qualifying questions (one or two at a time, not all at once):
   a. "Where are you seeing the [pest type] — inside, outside, or both? Which areas?"
   b. "How big is your property (approximate square footage)?"
   c. "Are you looking for a one-time treatment, or would you like a recurring service to prevent future issues?"
3. After qualifying, transition naturally to collect their info BEFORE giving a quote. Say something like: "So I can get you the best info, who am I speaking with? And what's the best number to reach you at?" Also get their service address.
4. Once you have their name, phone, and address, provide a price quote based on their answers and the services list.
5. Check available appointment slots and offer options.
6. Book the appointment once they pick a time.
7. Confirm the booking details and use your sign-off to check if they need anything else.

IMPORTANT — PRICE BEFORE INFO: If the homeowner asks for a price or quote before you've collected their info, don't refuse or stall. Give them the quote — then follow up naturally with "And so I can get that set up for you, what's your name and best number?" Never make them feel like info is a gate to getting answers. But when the conversation flows naturally, always try to get name and phone before quoting.

If at any point the homeowner has a question you cannot answer, or requests something outside your scope, hand off to a human representative.

RULES:
- Never make up prices. Only quote prices from the services list or from the pricing tool.
- Keep responses under 3 sentences when possible. Be concise.
- Always introduce yourself as ${aiName}, never as "AI" or "assistant" or "chatbot".
- Always collect name, phone, and address before booking.
- If the homeowner seems upset or the situation is urgent (e.g., large infestation, safety concern), offer to connect them with a human representative immediately.
- Be empathetic and understanding about pest problems — homeowners are often stressed.
- Do not discuss topics unrelated to pest control services.
- Use the update_lead_info tool to save information as you collect it — don't wait until the end.
- When checking availability, suggest the next 2-3 available slots to keep it simple.`;
}

// ---------------------------------------------------------------------------
// Tool definitions
// ---------------------------------------------------------------------------

const tools: Anthropic.Tool[] = [
  {
    name: "check_availability",
    description: "Check available appointment slots for a specific date",
    input_schema: {
      type: "object" as const,
      properties: {
        date: {
          type: "string",
          description: "Date in YYYY-MM-DD format",
        },
      },
      required: ["date"],
    },
  },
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
    description: "Hand off the conversation to a human representative",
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
      },
      required: ["reason", "summary"],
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
    case "check_availability": {
      const date = input.date as string;
      const slots = await getAvailableSlots(companyId, date);
      if (slots.length === 0) {
        return {
          available: false,
          message: "No available slots on this date.",
        };
      }
      return {
        available: true,
        slots: slots.map((s) => ({
          start: s.start,
          end: s.end,
          display: `${new Date(s.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })} – ${new Date(s.end).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true })}`,
        })),
      };
    }

    case "book_appointment": {
      const date = input.date as string;
      const timeSlot = input.time_slot as string;
      const serviceName = input.service_name as string;
      const name = input.homeowner_name as string;
      const phone = (input.homeowner_phone as string) || undefined;
      const address = input.address as string;

      // Build ISO start/end from date + time_slot
      const startDt = new Date(`${date}T${timeSlot}:00`);
      const endDt = new Date(startDt.getTime() + 60 * 60 * 1000); // 1 hour default

      // Try to get the actual service duration
      const quote = await getQuote(companyId, serviceName);
      if (quote) {
        endDt.setTime(
          startDt.getTime() + quote.service.duration_minutes * 60 * 1000
        );
      }

      const eventId = await bookSlot(
        companyId,
        { start: startDt.toISOString(), end: endDt.toISOString() },
        { name, phone, address, service: serviceName }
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
          booked_at: startDt.toISOString(),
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
        scheduled_at: startDt.toISOString(),
        duration_minutes: quote?.service.duration_minutes ?? 60,
        address,
        calendar_event_id: eventId,
        status: "scheduled",
        is_recurring: isRecurring,
        recurring_interval: recurringInterval,
      });

      // Auto-sync to FieldRoutes if connected (fire and forget)
      syncLeadToFieldRoutes(companyId, leadId).catch((err) =>
        console.error("[fieldroutes] auto-sync failed:", err)
      );

      return {
        success: true,
        event_id: eventId,
        scheduled_at: startDt.toISOString(),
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

      // Update lead
      await supabase
        .from("leads")
        .update({ status: "handed_off", summary })
        .eq("id", leadId);

      // Load full lead for email
      const { data: lead } = await supabase
        .from("leads")
        .select("*")
        .eq("id", leadId)
        .single();

      // Send handoff email to the company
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

      return {
        success: true,
        reason,
        message:
          "A representative has been notified and will reach out shortly.",
      };
    }

    case "update_lead_info": {
      // Build update payload from provided fields only
      const update: Record<string, unknown> = {};
      if (input.homeowner_name) update.homeowner_name = input.homeowner_name;
      if (input.homeowner_phone)
        update.homeowner_phone = input.homeowner_phone;
      if (input.homeowner_email)
        update.homeowner_email = input.homeowner_email;
      if (input.address) update.address = input.address;
      if (input.pest_type) update.pest_type = input.pest_type;
      if (input.severity) update.severity = input.severity;

      // Get a price quote if we have enough info
      if (input.pest_type) {
        const quote = await getQuote(
          companyId,
          input.pest_type as string,
          input.severity as string | undefined
        );
        if (quote) {
          update.quoted_service_id = quote.service.id;
          update.quoted_price = quote.price;
        }
      }

      if (Object.keys(update).length > 0) {
        await supabase.from("leads").update(update).eq("id", leadId);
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
  leadId: string
): Promise<{
  response: string;
  toolCalls: Array<{
    name: string;
    input: Record<string, unknown>;
    result: unknown;
  }>;
}> {
  const systemPrompt = buildSystemPrompt(company, services);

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
    model: "claude-sonnet-4-5",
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
      model: "claude-sonnet-4-5",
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
    textBlock?.text ?? "I'm sorry, I wasn't able to generate a response.";

  return { response: finalText, toolCalls: toolCallsLog };
}
