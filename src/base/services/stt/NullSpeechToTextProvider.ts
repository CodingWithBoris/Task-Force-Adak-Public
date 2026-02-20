/**
 * @file src/base/services/stt/NullSpeechToTextProvider.ts
 * @description Provides the null speech to text provider service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import { SpeechToTextProvider, SpeechToTextRequest, SpeechToTextResult } from "./types";

/**
 * Fallback provider that keeps the pipeline alive but does not send audio to any backend.
 * Use this when no STT API key is configured; it returns a placeholder transcript.
 */
export class NullSpeechToTextProvider implements SpeechToTextProvider {
  public readonly id = "null";

    /**
 * @description Checks whether configured meets expected conditions for service orchestration.
 * @returns True when the check passes; otherwise false.
 */
isConfigured(): boolean {
    return false;
  }

    /**
 * @description Handles logic for service orchestration.
 * @param request - Input request required to run this routine.
 * @returns Resolves when the routine has finished.
 */
async transcribe(request: SpeechToTextRequest): Promise<SpeechToTextResult | null> {
    // Preserve timing and attribution while making it obvious STT is not configured.
    return {
      text: "[speech captured but no STT provider configured]",
      confidence: 0,
      raw: { bytes: request.pcm.length },
    };
  }
}
