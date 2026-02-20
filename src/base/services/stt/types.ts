/**
 * @file src/base/services/stt/types.ts
 * @description Provides the types service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
export interface SpeechToTextRequest {
  /** Raw PCM buffer (signed 16-bit, little endian, 48kHz) */
  pcm: Buffer;
  language?: string;
  sampleRate?: number;
  channels?: number;
  userId?: string;
}

export interface SpeechToTextResult {
  text: string;
  confidence?: number;
  raw?: unknown;
}

export interface SpeechToTextProvider {
  /** Provider identifier (e.g., "deepgram", "openai") */
  id: string;
  isConfigured(): boolean;
  transcribe(request: SpeechToTextRequest): Promise<SpeechToTextResult | null>;
}
