/**
 * @file src/ai/interfaces/aiDocument.ts
 * @description Declares AI-facing ai document types that keep TF-A assistant inputs and outputs explicit and strongly typed.
 */
// src/ai/interfaces/AiDocument.ts
export interface AiDocument {
  title: string;
  content: string;
  source?: string;
  tags?: string[];
  embedding?: number[];
}