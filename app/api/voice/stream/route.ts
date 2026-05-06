import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    message:
      "Voice WebSocket streams are handled by the standalone voice server (lib/voice-server.ts). " +
      "Next.js App Router does not support WebSocket upgrades. " +
      "Run the voice server with: npx tsx lib/voice-server.ts",
    default_port: 8081,
    env_var: "VOICE_WS_PORT",
  });
}
