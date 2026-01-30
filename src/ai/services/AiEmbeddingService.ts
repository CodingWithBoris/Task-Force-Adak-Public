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
}
