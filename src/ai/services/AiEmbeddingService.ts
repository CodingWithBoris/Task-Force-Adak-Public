/**
 * @file src/ai/services/AiEmbeddingService.ts
 * @description Implements ai embedding service AI service logic, coordinating retrieval, generation, scoring, and guardrails used by TF-A assistant features.
 */
import "dotenv/config";
import OpenAI from "openai";
import logger from "../../utils/logger";

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
  logger.warn("[AI] OPENAI_API_KEY is missing. Set it in .env");
}

const openai = new OpenAI({
  apiKey: apiKey ?? "",
});

export default class AiEmbeddingService {
    /**
 * @description Handles logic for service orchestration.
 * @param text - Input text required to run this routine.
 * @returns Resolves when the routine has finished.
 */
static async embed(text: string): Promise<number[]> {
    try {
      const res = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: text,
      });
      return res.data[0].embedding;
    } catch (err) {
      logger.error("[AI] Embedding failed", err);
      throw err;
    }
  }

    /**
 * @description Handles embed for service orchestration.
 * @param texts - Input texts required to run this routine.
 * @returns Resolves when the routine has finished.
 */
static async batchEmbed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];

    try {
      const res = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: texts,
      });
      return res.data.map((d) => d.embedding);
    } catch (err) {
      logger.error("[AI] Batch embedding failed", err);
      throw err;
    }
  }
}
