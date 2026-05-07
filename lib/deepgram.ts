import WebSocket from "ws";

export interface TranscriptionStream {
  send(audio: Buffer): void;
  close(): void;
  on(event: "transcript", cb: (text: string, isFinal: boolean) => void): void;
  on(event: "utterance_end", cb: () => void): void;
  on(event: "error", cb: (err: Error) => void): void;
  on(event: "close", cb: () => void): void;
}

export function createTranscriptionStream(): Promise<TranscriptionStream> {
  return new Promise((resolve, reject) => {
    const apiKey = process.env.DEEPGRAM_API_KEY!;

    const params = new URLSearchParams({
      model: "nova-2",
      language: "en-US",
      smart_format: "true",
      encoding: "mulaw",
      sample_rate: "8000",
      channels: "1",
      interim_results: "true",
      endpointing: "300",
      utterance_end_ms: "1000",
    });

    const url = `wss://api.deepgram.com/v1/listen?${params.toString()}`;

    console.log("[deepgram] Connecting to WebSocket...");

    const ws = new WebSocket(url, {
      headers: { Authorization: `Token ${apiKey}` },
    });

    let isOpen = false;

    const listeners: {
      transcript: Array<(text: string, isFinal: boolean) => void>;
      utterance_end: Array<() => void>;
      error: Array<(err: Error) => void>;
      close: Array<() => void>;
    } = { transcript: [], utterance_end: [], error: [], close: [] };

    ws.on("open", () => {
      console.log("[deepgram] WebSocket open");
      isOpen = true;
      resolve({
        send(audio: Buffer) {
          if (!isOpen) return;
          try {
            ws.send(audio);
          } catch {
            isOpen = false;
          }
        },
        close() {
          isOpen = false;
          try {
            ws.send(JSON.stringify({ type: "CloseStream" }));
            ws.close();
          } catch {
            // already closed
          }
        },
        on(event: string, cb: never) {
          if (event in listeners) {
            (listeners as Record<string, Array<unknown>>)[event].push(cb);
          }
        },
      });
    });

    ws.on("message", (raw) => {
      try {
        const data = JSON.parse(raw.toString());

        if (data.type === "Metadata") {
          console.log("[deepgram] Metadata received — stream active");
          return;
        }

        if (data.type === "UtteranceEnd") {
          console.log("[deepgram] UtteranceEnd");
          for (const cb of listeners.utterance_end) cb();
          return;
        }

        if (data.type === "Results") {
          const transcript = data.channel?.alternatives?.[0]?.transcript;
          if (transcript && transcript.trim().length > 0) {
            const isFinal = data.is_final ?? false;
            console.log(`[deepgram] ${isFinal ? "Final" : "Interim"}: "${transcript.trim()}"`);
            for (const cb of listeners.transcript) {
              cb(transcript.trim(), isFinal);
            }
          }
        }
      } catch (err) {
        console.error("[deepgram] Failed to parse message:", err);
      }
    });

    ws.on("error", (err) => {
      console.error("[deepgram] WebSocket error:", err);
      isOpen = false;
      for (const cb of listeners.error) {
        cb(err instanceof Error ? err : new Error(String(err)));
      }
      reject(err);
    });

    ws.on("close", () => {
      console.log("[deepgram] WebSocket closed");
      isOpen = false;
      for (const cb of listeners.close) cb();
    });

    setTimeout(() => {
      if (!isOpen) {
        console.error("[deepgram] Connection timeout");
        reject(new Error("Deepgram connection timeout"));
      }
    }, 5000);
  });
}
