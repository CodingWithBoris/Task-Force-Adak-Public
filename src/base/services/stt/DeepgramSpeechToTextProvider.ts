import fetch from "node-fetch";
import { SpeechToTextProvider, SpeechToTextRequest, SpeechToTextResult } from "./types";

function pcmToWav(pcm: Buffer, sampleRate: number, channels: number): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * 2;
  const blockAlign = channels * 2;

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // Audio format PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(16, 34); // bits per sample
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);

  return Buffer.concat([header, pcm]);
}

export class DeepgramSpeechToTextProvider implements SpeechToTextProvider {
  public readonly id = "deepgram";
  private readonly apiKey?: string;
  private readonly model?: string;

  constructor(apiKey?: string, model = "nova-2") {
    this.apiKey = apiKey;
    this.model = model;
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  async transcribe(request: SpeechToTextRequest): Promise<SpeechToTextResult | null> {
    if (!this.apiKey) return null;

    const sampleRate = request.sampleRate ?? 48000;
    const channels = request.channels ?? 1;

    const url = new URL("https://api.deepgram.com/v1/listen");
    if (this.model) url.searchParams.set("model", this.model);
    if (request.language) url.searchParams.set("language", request.language);

    // Wrap PCM in a simple WAV container to avoid content-type parsing issues.
    const wavBuffer = pcmToWav(request.pcm, sampleRate, channels);

    const res = await fetch(url.toString(), {
      method: "POST",
      headers: {
        Authorization: `Token ${this.apiKey}`,
        "Content-Type": `audio/wav`,
        "User-Agent": "tfa-transcript-bot",
      },
      body: wavBuffer,
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Deepgram transcription failed: ${res.status} ${res.statusText} - ${body}`);
    }

    const json: any = await res.json();
    const alt = json?.results?.channels?.[0]?.alternatives?.[0];
    if (!alt?.transcript) return null;

    return {
      text: String(alt.transcript),
      confidence: typeof alt.confidence === "number" ? alt.confidence : undefined,
      raw: json,
    };
  }
}
