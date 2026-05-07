/**
 * Standalone WebSocket server for Twilio Media Streams.
 * Next.js App Router cannot handle WebSocket upgrades, so this runs separately.
 *
 * Usage: npx tsx lib/voice-server.ts
 * Default port: 8081 (set VOICE_WS_PORT to override)
 */
import { WebSocketServer, WebSocket } from "ws";
import { createTranscriptionStream, type TranscriptionStream } from "./deepgram";
import { textToSpeechBuffer } from "./elevenlabs";
import { chat as aiChat } from "./anthropic";
import { createServiceClient } from "./supabase/server";
import { transferCall } from "./twilio";

const PORT = parseInt(process.env.PORT || process.env.VOICE_WS_PORT || "8081", 10);

interface TwilioMediaMessage {
  event: "connected" | "start" | "media" | "stop" | "mark";
  sequenceNumber?: string;
  start?: {
    streamSid: string;
    callSid: string;
    customParameters?: Record<string, string>;
  };
  media?: {
    track: string;
    chunk: string;
    timestamp: string;
    payload: string;
  };
  mark?: {
    name: string;
  };
  streamSid?: string;
}

interface CallSession {
  streamSid: string;
  callSid: string;
  companyId: string;
  leadId: string;
  callerPhone: string | null;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  transcriptBuffer: string;
  isSpeaking: boolean;
  isProcessing: boolean;
  pendingAudioMarks: Set<string>;
  markCounter: number;
  _mediaCount?: number;
}

async function initSession(
  companyId: string,
  callerPhone: string | null
): Promise<{ leadId: string }> {
  const supabase = createServiceClient();

  const insert: Record<string, unknown> = {
    company_id: companyId,
    channel: "voice",
    status: "tracking",
  };
  if (callerPhone) {
    insert.homeowner_phone = callerPhone;
  }

  const { data: lead } = await supabase
    .from("leads")
    .insert(insert)
    .select("id")
    .single();

  return { leadId: lead?.id ?? "" };
}

function handleConnection(ws: WebSocket) {
  let session: CallSession | null = null;
  let sttStream: TranscriptionStream | null = null;

  ws.on("message", async (raw) => {
    let msg: TwilioMediaMessage;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    switch (msg.event) {
      case "connected":
        console.log("[voice] Twilio stream connected");
        break;

      case "start": {
        const streamSid = msg.start!.streamSid;
        const callSid = msg.start!.callSid;
        const companyId = msg.start!.customParameters?.company_id ?? "";
        const callerPhone = msg.start!.customParameters?.caller_phone ?? null;

        console.log("[voice] Stream start — company:", companyId, "call:", callSid, "caller:", callerPhone);

        if (!companyId) {
          console.error("[voice] No company_id in stream parameters");
          ws.close();
          return;
        }

        const { leadId } = await initSession(companyId, callerPhone);
        console.log("[voice] Session initialized — lead:", leadId);

        session = {
          streamSid,
          callSid,
          companyId,
          leadId,
          callerPhone,
          messages: [],
          transcriptBuffer: "",
          isSpeaking: false,
          isProcessing: false,
          pendingAudioMarks: new Set(),
          markCounter: 0,
        };

        try {
          sttStream = await createTranscriptionStream();
          console.log("[voice] STT stream created");
        } catch (err) {
          console.error("[voice] STT stream creation failed:", err);
          break;
        }

        sttStream.on("transcript", (text: string, isFinal: boolean) => {
          if (!session) return;
          console.log(`[voice] Transcript (final=${isFinal}): "${text}"`);

          if (isFinal) {
            session.transcriptBuffer +=
              (session.transcriptBuffer ? " " : "") + text;
          }

          // If user starts speaking while we're playing audio, interrupt
          if (session.pendingAudioMarks.size > 0 && !session.isSpeaking) {
            session.isSpeaking = true;
            clearTwilioAudio(ws, session.streamSid);
            session.pendingAudioMarks.clear();
          }
        });

        // UtteranceEnd fires when the speaker stops talking
        sttStream.on("utterance_end", () => {
          if (!session || !session.transcriptBuffer.trim()) return;
          session.isSpeaking = false;
          processUtterance(ws, session);
        });

        sttStream.on("error", (err: Error) => {
          console.error("[voice] STT error:", err);
        });

        // Send initial greeting
        const supabase = createServiceClient();
        const { data: company } = await supabase
          .from("companies")
          .select("name, ai_name, ai_greeting")
          .eq("id", companyId)
          .single();

        const aiName = company?.ai_name || "Alex";
        const greeting = `Hi, this is ${aiName} with ${company?.name ?? "us"}. Who am I speaking with, and how can I help you today?`;

        session.messages.push({ role: "assistant", content: greeting });

        // Save greeting to DB
        await supabase.from("messages").insert({
          lead_id: session.leadId,
          company_id: session.companyId,
          role: "assistant",
          content: greeting,
          channel: "voice",
        });

        const audioBuffer = await textToSpeechBuffer(greeting);
        if (audioBuffer) {
          sendAudioToTwilio(ws, session, audioBuffer);
        }

        break;
      }

      case "media": {
        if (!sttStream || !msg.media?.payload) break;
        if (!session) break;
        if (!session._mediaCount) session._mediaCount = 0;
        session._mediaCount++;
        if (session._mediaCount === 1) console.log("[voice] First audio chunk received");
        if (session._mediaCount % 500 === 0) console.log(`[voice] Audio chunks received: ${session._mediaCount}`);
        const audio = Buffer.from(msg.media.payload, "base64");
        sttStream.send(audio);
        break;
      }

      case "mark": {
        if (!session || !msg.mark?.name) break;
        session.pendingAudioMarks.delete(msg.mark.name);
        break;
      }

      case "stop": {
        console.log("[voice] Stream stopped");
        cleanup();
        break;
      }
    }
  });

  ws.on("close", () => {
    console.log("[voice] WebSocket closed");
    cleanup();
  });

  ws.on("error", (err) => {
    console.error("[voice] WebSocket error:", err);
    cleanup();
  });

  function cleanup() {
    sttStream?.close();
    session = null;
    sttStream = null;
  }
}

async function processUtterance(ws: WebSocket, session: CallSession) {
  const userText = session.transcriptBuffer.trim();
  if (!userText || session.isProcessing) return;

  session.transcriptBuffer = "";
  session.isProcessing = true;

  console.log(`[voice] User said: "${userText}"`);

  session.messages.push({ role: "user", content: userText });

  const supabase = createServiceClient();

  await supabase.from("messages").insert({
    lead_id: session.leadId,
    company_id: session.companyId,
    role: "user",
    content: userText,
    channel: "voice",
  });

  const { data: company } = await supabase
    .from("companies")
    .select("id, name, phone, email, ai_name, ai_greeting, ai_sign_off, handoff_mode, company_context")
    .eq("id", session.companyId)
    .single();

  const { data: services } = await supabase
    .from("services")
    .select(
      "id, name, description, base_price, recurring_price, duration_minutes, service_category"
    )
    .eq("company_id", session.companyId)
    .eq("active", true);

  if (!company) {
    session.isProcessing = false;
    return;
  }

  const result = await aiChat(
    company,
    services ?? [],
    session.messages,
    session.companyId,
    session.leadId,
    "voice"
  );

  session.messages.push({ role: "assistant", content: result.response });

  await supabase.from("messages").insert({
    lead_id: session.leadId,
    company_id: session.companyId,
    role: "assistant",
    content: result.response,
    channel: "voice",
  });

  // Check if the AI requested a handoff
  const handoffCall = result.toolCalls.find(
    (tc) => tc.name === "request_handoff"
  );
  if (handoffCall && company.phone) {
    const audioBuffer = await textToSpeechBuffer(result.response);
    if (audioBuffer) {
      sendAudioToTwilio(ws, session, audioBuffer);
    }
    // Wait a moment for the audio to play, then transfer
    setTimeout(async () => {
      const transferred = await transferCall(session.callSid, company.phone!);
      if (!transferred) {
        console.error("[voice] Transfer failed for call", session.callSid);
      }
    }, 3000);
    session.isProcessing = false;
    return;
  }

  const audioBuffer = await textToSpeechBuffer(result.response);
  if (audioBuffer) {
    sendAudioToTwilio(ws, session, audioBuffer);
  }

  session.isProcessing = false;
}

function sendAudioToTwilio(
  ws: WebSocket,
  session: CallSession,
  audio: Buffer
) {
  // 20ms of mulaw at 8000Hz = 160 bytes
  const CHUNK_SIZE = 160;
  for (let i = 0; i < audio.length; i += CHUNK_SIZE) {
    const chunk = audio.subarray(i, i + CHUNK_SIZE);
    ws.send(
      JSON.stringify({
        event: "media",
        streamSid: session.streamSid,
        media: { payload: chunk.toString("base64") },
      })
    );
  }

  // Send a mark so we know when this audio finishes playing
  const markName = `audio_${++session.markCounter}`;
  session.pendingAudioMarks.add(markName);
  ws.send(
    JSON.stringify({
      event: "mark",
      streamSid: session.streamSid,
      mark: { name: markName },
    })
  );
}

function clearTwilioAudio(ws: WebSocket, streamSid: string) {
  ws.send(
    JSON.stringify({
      event: "clear",
      streamSid,
    })
  );
}

// ---------------------------------------------------------------------------
// Start server
// ---------------------------------------------------------------------------

if (require.main === module) {
  process.on("uncaughtException", (err) => {
    console.error("[voice] Uncaught exception (kept alive):", err.message);
  });
  process.on("unhandledRejection", (err) => {
    console.error("[voice] Unhandled rejection (kept alive):", err);
  });

  const wss = new WebSocketServer({ port: PORT });
  console.log(`[voice] WebSocket server listening on ws://localhost:${PORT}`);

  wss.on("connection", handleConnection);

  process.on("SIGTERM", () => {
    console.log("[voice] Shutting down...");
    wss.close();
    process.exit(0);
  });
}

export { handleConnection };
