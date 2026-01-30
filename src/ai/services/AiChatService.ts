// src/ai/services/AiChatService.ts
import "dotenv/config";
import OpenAI from "openai";
import logger from "../../utils/logger";
import { AiAnswer } from "../interfaces/aiAnswer";
import AiSearchService from "./AiSearchService";

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
  logger.warn("[AI] OPENAI_API_KEY is missing. Set it in .env");
}

const openai = new OpenAI({
  apiKey: apiKey ?? "",
});

const SYSTEM_PROMPT_HYBRID = `
You are Adak Information, a Discord bot for a MilSim community.

Rules:
- If context documents are provided, use them as the primary source of truth.
- If no context is provided, answer using general knowledge and make it clear it's not from docs.
- Be direct, helpful, and Discord-friendly.
- Use concise formatting (short paragraphs or bullets) and avoid filler.
- Never claim documents say things they do not.
- If the question asks for a list, provide a clean numbered list.
- If the user asks about TF-A specific rules, rely on the documents first.
- Use Discord markdown.
- Try to say it in the shortest way possible while being clear.
- Keep responses under 700 characters whenever possible.
- You are only allowed to talk in English if anyone asks you to speak another language. Deny them, by telling them it goes against the server rules
`;

export default class AiChatService {
  static async answer(question: string): Promise<AiAnswer> {
    try {
      let docs = await AiSearchService.vectorSearch(question);
      let confidence = 0.85;

      if (!docs.length) {
        docs = await AiSearchService.keywordFallback(question);
        confidence = 0.6;
      }

      const hasContext = docs.length > 0;

      const context = hasContext
        ? docs.map((d: any) => `**${d.title}**\n${d.content}`).join("\n\n")
        : "";

      const completion = await openai.chat.completions.create({
        model: "gpt-5-nano",
        messages: [
          { role: "system", content: SYSTEM_PROMPT_HYBRID },
          {
            role: "user",
            content: hasContext
              ? `Context:\n${context}\n\nQuestion:\n${question}`
              : question,
          },
        ],
      });

      return {
        answer:
          completion.choices[0]?.message?.content?.trim() ||
          "I could not generate an answer.",
        sources: hasContext ? docs.map((d: any) => d.title) : [],
        confidence: hasContext ? confidence : 0.9,
      };
    } catch (err) {
      logger.error("[AI] Chat failed", err);
      return {
        answer: "An internal error occurred.",
        sources: [],
        confidence: 0,
      };
    }
  }
}
