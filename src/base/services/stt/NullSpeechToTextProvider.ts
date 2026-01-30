import { SpeechToTextProvider, SpeechToTextRequest, SpeechToTextResult } from "./types";

/**
 * Fallback provider that keeps the pipeline alive but does not send audio to any backend.
 * Use this when no STT API key is configured; it returns a placeholder transcript.
 */
export class NullSpeechToTextProvider implements SpeechToTextProvider {
  public readonly id = "null";

  isConfigured(): boolean {
    return false;
  }

  async transcribe(request: SpeechToTextRequest): Promise<SpeechToTextResult | null> {
    // Preserve timing and attribution while making it obvious STT is not configured.
    return {
      text: "[speech captured but no STT provider configured]",
      confidence: 0,
      raw: { bytes: request.pcm.length },
    };
  }
}
