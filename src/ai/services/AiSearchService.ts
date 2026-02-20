/**
 * @file src/ai/services/AiSearchService.ts
 * @description Implements ai search service AI service logic, coordinating retrieval, generation, scoring, and guardrails used by TF-A assistant features.
 */
// src/ai/services/AiSearchService.ts
import AiDocumentModel from "../models/aiDocument.models";
import AiEmbeddingService from "./AiEmbeddingService";

const VECTOR_LIMIT = 6;
const KEYWORD_LIMIT = 4;

export default class AiSearchService {
    /**
 * @description Handles search for service orchestration.
 * @param query - Input query required to run this routine.
 * @returns Resolves when the routine has finished.
 */
static async vectorSearch(query: string) {
    try {
      const embedding = await AiEmbeddingService.embed(query);

      return await AiDocumentModel.aggregate([
        {
          $vectorSearch: {
            index: "ai_documents_vector",
            path: "embedding",
            queryVector: embedding,
            numCandidates: 100,
            limit: VECTOR_LIMIT,
          },
        },
        {
          $project: {
            title: 1,
            content: 1,
            score: { $meta: "vectorSearchScore" },
          },
        },
      ]);
    } catch {
      return [];
    }
  }

    /**
 * @description Handles fallback for service orchestration.
 * @param query - Input query required to run this routine.
 * @returns Resolves when the routine has finished.
 */
static async keywordFallback(query: string) {
    try {
      return await AiDocumentModel.find(
        { $text: { $search: query } },
        { score: { $meta: "textScore" }, title: 1, content: 1 },
      )
        .sort({ score: { $meta: "textScore" } })
        .limit(KEYWORD_LIMIT)
        .lean();
    } catch {
      return [];
    }
  }
}
