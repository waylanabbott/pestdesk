import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    message:
      "Voice WebSocket streams are handled by the standalone voice server (lib/voice-server.ts). " +
      "Next.js App Router does not support WebSocket upgrades. " +
      "Run the voice server with: npx tsx lib/voice-server.ts",
    default_port: 8081,
    env_var: "VOICE_WS_PORT",
    env_vars_needed: [
      "VOICE_WS_PORT (default 8081)",
      "VOICE_WS_HOST (e.g. your-app.ngrok.io:8081 or voice.yourdomain.com)",
      "DEEPGRAM_API_KEY",
      "ELEVENLABS_API_KEY",
      "ELEVENLABS_VOICE_ID (optional, defaults to Rachel)",
      "TWILIO_ACCOUNT_SID",
      "TWILIO_AUTH_TOKEN",
    ],
  });
}
