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
 * Simple factory to pick a provider based on config or environment.
 * Currently ships Deepgram and a Null fallback; swap in additional providers as needed.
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
