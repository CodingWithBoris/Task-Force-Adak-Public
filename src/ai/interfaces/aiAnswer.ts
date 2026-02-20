/**
 * @file src/ai/interfaces/aiAnswer.ts
 * @description Declares AI-facing ai answer types that keep TF-A assistant inputs and outputs explicit and strongly typed.
 */
// src/ai/interfaces/AiAnswer.ts
export interface AiAnswer {
  answer: string;
  sources?: string[];
  confidence: number;
}
