import { DeepgramClient } from "@deepgram/sdk";

let _client: DeepgramClient | null = null;
function getClient() {
  if (!_client) {
    _client = new DeepgramClient({ apiKey: process.env.DEEPGRAM_API_KEY! });
  }
  return _client;
}

export interface TranscriptionStream {
  send(audio: Buffer): void;
  close(): void;
  on(event: "transcript", cb: (text: string, isFinal: boolean) => void): void;
  on(event: "error", cb: (err: Error) => void): void;
  on(event: "close", cb: () => void): void;
}

export async function createTranscriptionStream(): Promise<TranscriptionStream> {
  const client = getClient();

  const socket = await client.listen.v1.connect({
    model: "nova-2",
    language: "en-US",
    smart_format: "true",
    encoding: "mulaw",
    sample_rate: 8000 as never,
    channels: 1 as never,
    interim_results: "true",
    endpointing: 300 as never,
    utterance_end_ms: 1000 as never,
    Authorization: `Token ${process.env.DEEPGRAM_API_KEY!}`,
  });

  const listeners: {
    transcript: Array<(text: string, isFinal: boolean) => void>;
    error: Array<(err: Error) => void>;
    close: Array<() => void>;
  } = { transcript: [], error: [], close: [] };

  socket.on("message", (data) => {
    if (data.type === "Results") {
      const transcript = data.channel?.alternatives?.[0]?.transcript;
      if (transcript && transcript.trim().length > 0) {
        const isFinal = data.is_final ?? false;
        for (const cb of listeners.transcript) {
          cb(transcript.trim(), isFinal);
        }
      }
    }
  });

  socket.on("error", (err) => {
    for (const cb of listeners.error) {
      cb(err instanceof Error ? err : new Error(String(err)));
    }
  });

  socket.on("close", () => {
    for (const cb of listeners.close) {
      cb();
    }
  });

  return {
    send(audio: Buffer) {
      socket.sendMedia(audio);
    },
    close() {
      socket.sendCloseStream({ type: "CloseStream" });
    },
    on(event: "transcript" | "error" | "close", cb: never) {
      if (event in listeners) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (listeners as any)[event].push(cb);
      }
    },
  };
}
