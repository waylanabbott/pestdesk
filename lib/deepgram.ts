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
  on(event: "utterance_end", cb: () => void): void;
  on(event: "error", cb: (err: Error) => void): void;
  on(event: "close", cb: () => void): void;
}

export async function createTranscriptionStream(): Promise<TranscriptionStream> {
  const client = getClient();

  console.log("[deepgram] Creating transcription stream...");

  const socket = await client.listen.v1.connect({
    model: "nova-2",
    language: "en-US",
    smart_format: "true",
    encoding: "mulaw",
    sample_rate: 8000,
    channels: 1,
    interim_results: "true",
    endpointing: 300,
    utterance_end_ms: 1000,
    Authorization: `Token ${process.env.DEEPGRAM_API_KEY!}`,
  });

  console.log("[deepgram] connect() resolved — socket is open");

  let isOpen = true;
  let messageCount = 0;

  const listeners: {
    transcript: Array<(text: string, isFinal: boolean) => void>;
    utterance_end: Array<() => void>;
    error: Array<(err: Error) => void>;
    close: Array<() => void>;
  } = { transcript: [], utterance_end: [], error: [], close: [] };

  socket.on("message", (data) => {
    messageCount++;
    if (messageCount <= 3) {
      console.log("[deepgram] Message #" + messageCount + ":", JSON.stringify(data).slice(0, 200));
    }

    if (data.type === "UtteranceEnd") {
      console.log("[deepgram] UtteranceEnd received");
      for (const cb of listeners.utterance_end) cb();
      return;
    }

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
    console.error("[deepgram] Socket error:", err);
    isOpen = false;
    for (const cb of listeners.error) {
      cb(err instanceof Error ? err : new Error(String(err)));
    }
  });

  socket.on("close", () => {
    isOpen = false;
    for (const cb of listeners.close) cb();
  });

  return {
    send(audio: Buffer) {
      if (!isOpen) return;
      try {
        socket.sendMedia(audio);
      } catch {
        isOpen = false;
      }
    },
    close() {
      isOpen = false;
      try {
        socket.sendCloseStream({ type: "CloseStream" });
      } catch {
        // already closed
      }
    },
    on(event: string, cb: never) {
      if (event in listeners) {
        (listeners as Record<string, Array<unknown>>)[event].push(cb);
      }
    },
  };
}
