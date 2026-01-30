// src/ai/interfaces/AiAnswer.ts
export interface AiAnswer {
  answer: string;
  sources?: string[];
  confidence: number;
}
