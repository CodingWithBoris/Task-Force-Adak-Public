/**
 * @file src/ai/services/AiContextService.ts
 * @description Implements ai context service AI service logic, coordinating retrieval, generation, scoring, and guardrails used by TF-A assistant features.
 */
import AiDocumentModel from "../models/aiDocument.models";
import AiEmbeddingService from "./AiEmbeddingService";
import { chunkText } from "../utils/textChunker";
import logger from "../../utils/logger";

const EMBEDDING_BATCH_SIZE = 100;

export default class AiContextService {
    /**
 * @description Handles chunks in batches for service orchestration.
 * @param chunks - Input chunks required to run this routine.
 * @returns Resolves when the routine has finished.
 */
private static async embedChunksInBatches(chunks: string[]): Promise<number[][]> {
    const embeddings: number[][] = [];

    for (let i = 0; i < chunks.length; i += EMBEDDING_BATCH_SIZE) {
      const batch = chunks.slice(i, i + EMBEDDING_BATCH_SIZE);
      const batchEmbeddings = await AiEmbeddingService.batchEmbed(batch);
      embeddings.push(...batchEmbeddings);
    }

    return embeddings;
  }

    /**
 * @description Handles document for service orchestration.
 * @param title - Input title required to run this routine.
 * @param content - Input content required to run this routine.
 * @param source - Input source required to run this routine.
 * @param tags - Input tags required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
static async ingestDocument(
    title: string,
    content: string,
    source?: string,
    tags?: string[],
  ): Promise<void> {
    const chunks = chunkText(content);
    if (!chunks.length) return;

    const embeddings = await this.embedChunksInBatches(chunks);

    const documents = chunks.map((chunk, index) => ({
      title,
      content: chunk,
      source,
      tags,
      embedding: embeddings[index],
    }));

    try {
      await AiDocumentModel.insertMany(documents);
      logger.info(`[AI] Ingested ${documents.length} chunks for \"${title}\"`);
    } catch (err) {
      logger.error("[AI] Document ingestion failed", err);
      throw err;
    }
  }

    /**
 * @description Replaces document by source for service orchestration.
 * @param title - Input title required to run this routine.
 * @param content - Input content required to run this routine.
 * @param source - Input source required to run this routine.
 * @param tags - Input tags required to run this routine.
 * @returns Resolves when the routine has finished.
 */
static async replaceDocumentBySource(
    title: string,
    content: string,
    source: string,
    tags?: string[],
  ): Promise<number> {
    const chunks = chunkText(content);
    if (!chunks.length) return 0;

    const embeddings = await this.embedChunksInBatches(chunks);
    const documents = chunks.map((chunk, index) => ({
      title,
      content: chunk,
      source,
      tags,
      embedding: embeddings[index],
    }));

    try {
      await AiDocumentModel.deleteMany({ source });
      await AiDocumentModel.insertMany(documents);
      logger.info(
        `[AI] Replaced document source "${source}" with ${documents.length} chunks for "${title}"`,
      );
      return documents.length;
    } catch (err) {
      logger.error("[AI] Document replace failed", err);
      throw err;
    }
  }
}
