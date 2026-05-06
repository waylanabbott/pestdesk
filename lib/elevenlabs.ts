const ELEVENLABS_API_URL = "https://api.elevenlabs.io/v1";

function getApiKey(): string {
  return process.env.ELEVENLABS_API_KEY!;
}

function getVoiceId(): string {
  return process.env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM";
}

export async function textToSpeechStream(
  text: string
): Promise<ReadableStream<Uint8Array> | null> {
  try {
    const response = await fetch(
      `${ELEVENLABS_API_URL}/text-to-speech/${getVoiceId()}/stream`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "xi-api-key": getApiKey(),
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_turbo_v2",
          output_format: "ulaw_8000",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
          },
        }),
      }
    );

    if (!response.ok) {
      console.error(
        "[elevenlabs] TTS failed:",
        response.status,
        await response.text()
      );
      return null;
    }

    return response.body;
  } catch (err) {
    console.error("[elevenlabs] TTS error:", err);
    return null;
  }
}

export async function textToSpeechBuffer(
  text: string
): Promise<Buffer | null> {
  const stream = await textToSpeechStream(text);
  if (!stream) return null;

  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }

  return Buffer.concat(chunks);
}
