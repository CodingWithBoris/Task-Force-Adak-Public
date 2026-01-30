// src/ai/interfaces/AiDocument.ts
export interface AiDocument {
  title: string;
  content: string;
  source?: string;
  tags?: string[];
  embedding?: number[];
}