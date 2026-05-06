/**
 * Standalone WebSocket server for Twilio Media Streams.
 * Next.js App Router cannot handle WebSocket upgrades, so this runs separately.
 *
 * Usage: npx tsx lib/voice-server.ts
 * Default port: 8081 (set VOICE_WS_PORT to override)
 */
import { WebSocketServer, WebSocket } from "ws";
import { createTranscriptionStream } from "./deepgram";
import { textToSpeechBuffer } from "./elevenlabs";
import { chat as aiChat } from "./anthropic";
import { createServiceClient } from "./supabase/server";

const PORT = parseInt(process.env.VOICE_WS_PORT || "8081", 10);

interface TwilioMediaMessage {
  event: "connected" | "start" | "media" | "stop";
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
    payload: string; // base64 mulaw audio
  };
  streamSid?: string;
}

interface CallSession {
  streamSid: string;
  callSid: string;
  companyId: string;
  leadId: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  transcriptBuffer: string;
  silenceTimer: ReturnType<typeof setTimeout> | null;
}

async function initSession(
  callSid: string,
  companyId: string
): Promise<{ leadId: string }> {
  const supabase = createServiceClient();

  const { data: lead } = await supabase
    .from("leads")
    .insert({
      company_id: companyId,
      channel: "voice",
      status: "new",
    })
    .select("id")
    .single();

  return { leadId: lead?.id ?? "" };
}

function handleConnection(ws: WebSocket) {
  let session: CallSession | null = null;
  let sttStream: Awaited<ReturnType<typeof createTranscriptionStream>> | null = null;

  ws.on("message", async (raw) => {
    let msg: TwilioMediaMessage;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    switch (msg.event) {
      case "connected":
        console.log("[voice] Twilio connected");
        break;

      case "start": {
        const streamSid = msg.start!.streamSid;
        const callSid = msg.start!.callSid;
        const companyId =
          msg.start!.customParameters?.company_id ?? "";

        if (!companyId) {
          console.error("[voice] No company_id in stream parameters");
          ws.close();
          return;
        }

        const { leadId } = await initSession(callSid, companyId);

        session = {
          streamSid,
          callSid,
          companyId,
          leadId,
          messages: [],
          transcriptBuffer: "",
          silenceTimer: null,
        };

        // Start Deepgram STT
        sttStream = await createTranscriptionStream();

        sttStream.on("transcript", (text: string, isFinal: boolean) => {
          if (!session) return;

          if (isFinal) {
            session.transcriptBuffer += (session.transcriptBuffer ? " " : "") + text;

            // Reset silence timer — process after 1.5s of silence
            if (session.silenceTimer) clearTimeout(session.silenceTimer);
            session.silenceTimer = setTimeout(() => {
              processUtterance(ws, session!);
            }, 1500);
          }
        });

        sttStream.on("error", (err: Error) => {
          console.error("[voice] STT error:", err);
        });

        // Send initial greeting via TTS
        const supabase = createServiceClient();
        const { data: company } = await supabase
          .from("companies")
          .select("name")
          .eq("id", companyId)
          .single();

        const greeting = `Hi, thanks for calling ${company?.name ?? "us"}! How can I help you today?`;
        session.messages.push({ role: "assistant", content: greeting });

        const audioBuffer = await textToSpeechBuffer(greeting);
        if (audioBuffer) {
          sendAudioToTwilio(ws, session.streamSid, audioBuffer);
        }

        break;
      }

      case "media": {
        if (!sttStream || !msg.media?.payload) break;
        const audio = Buffer.from(msg.media.payload, "base64");
        sttStream.send(audio);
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
    if (session?.silenceTimer) clearTimeout(session.silenceTimer);
    sttStream?.close();
    session = null;
    sttStream = null;
  }
}

async function processUtterance(ws: WebSocket, session: CallSession) {
  const userText = session.transcriptBuffer.trim();
  if (!userText) return;
  session.transcriptBuffer = "";

  console.log(`[voice] User said: "${userText}"`);

  session.messages.push({ role: "user", content: userText });

  // Save user message to DB
  const supabase = createServiceClient();
  await supabase.from("messages").insert({
    lead_id: session.leadId,
    company_id: session.companyId,
    role: "user",
    content: userText,
    channel: "voice",
  });

  // Get company + services for AI
  const { data: company } = await supabase
    .from("companies")
    .select("id, name, phone, email")
    .eq("id", session.companyId)
    .single();

  const { data: services } = await supabase
    .from("services")
    .select("id, name, description, base_price, recurring_price, duration_minutes, service_category")
    .eq("company_id", session.companyId)
    .eq("active", true);

  if (!company) return;

  const result = await aiChat(
    company,
    services ?? [],
    session.messages,
    session.companyId,
    session.leadId
  );

  session.messages.push({ role: "assistant", content: result.response });

  // Save assistant message
  await supabase.from("messages").insert({
    lead_id: session.leadId,
    company_id: session.companyId,
    role: "assistant",
    content: result.response,
    channel: "voice",
  });

  // Convert to speech and send
  const audioBuffer = await textToSpeechBuffer(result.response);
  if (audioBuffer) {
    sendAudioToTwilio(ws, session.streamSid, audioBuffer);
  }
}

function sendAudioToTwilio(
  ws: WebSocket,
  streamSid: string,
  audio: Buffer
) {
  const CHUNK_SIZE = 320; // 20ms of mulaw at 8000Hz
  for (let i = 0; i < audio.length; i += CHUNK_SIZE) {
    const chunk = audio.subarray(i, i + CHUNK_SIZE);
    const payload = JSON.stringify({
      event: "media",
      streamSid,
      media: {
        payload: chunk.toString("base64"),
      },
    });
    ws.send(payload);
  }
}

// ---------------------------------------------------------------------------
// Start server
// ---------------------------------------------------------------------------

if (require.main === module) {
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
