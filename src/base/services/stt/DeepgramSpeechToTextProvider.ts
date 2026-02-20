/**
 * @file src/base/services/stt/DeepgramSpeechToTextProvider.ts
 * @description Provides the deepgram speech to text provider service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import fetch from "node-fetch";
import { SpeechToTextProvider, SpeechToTextRequest, SpeechToTextResult } from "./types";

/**
 * @description Handles to wav for service orchestration.
 * @param pcm - Input pcm required to run this routine.
 * @param sampleRate - Input sample rate required to run this routine.
 * @param channels - Input channels required to run this routine.
 * @returns Returns the computed result for this routine.
 */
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

    /**
 * @description Initializes DeepgramSpeechToTextProvider with dependencies required for service orchestration.
 * @param apiKey - Input api key required to run this routine.
 * @param model - Input model required to run this routine.
 */
constructor(apiKey?: string, model = "nova-2") {
    this.apiKey = apiKey;
    this.model = model;
  }

    /**
 * @description Checks whether configured meets expected conditions for service orchestration.
 * @returns True when the check passes; otherwise false.
 */
isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

    /**
 * @description Handles logic for service orchestration.
 * @param request - Input request required to run this routine.
 * @returns Resolves when the routine has finished.
 */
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
