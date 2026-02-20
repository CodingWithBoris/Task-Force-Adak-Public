/**
 * @file src/base/services/stt/index.ts
 * @description Provides the stt module service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import { DeepgramSpeechToTextProvider } from "./DeepgramSpeechToTextProvider";
import { NullSpeechToTextProvider } from "./NullSpeechToTextProvider";
import { SpeechToTextProvider } from "./types";

export interface SpeechToTextConfig {
  provider?: "deepgram" | "openai" | "google" | "null";
  apiKey?: string;
  language?: string;
  model?: string;
}

/**
 * @description Creates speech to text provider for service orchestration.
 * @param cfg - Input cfg required to create the required output.
 * @returns Returns the computed result for this routine.
 */
export function createSpeechToTextProvider(cfg?: SpeechToTextConfig): SpeechToTextProvider {
  const provider = (cfg?.provider ?? process.env.STT_PROVIDER ?? "deepgram").toLowerCase();

  if (provider === "deepgram") {
    const apiKey = cfg?.apiKey ?? process.env.DEEPGRAM_API_KEY;
    return new DeepgramSpeechToTextProvider(apiKey, cfg?.model ?? process.env.DEEPGRAM_MODEL);
  }

  // Placeholder for OpenAI/Google wiring; fall back to null until implemented.
  return new NullSpeechToTextProvider();
}
