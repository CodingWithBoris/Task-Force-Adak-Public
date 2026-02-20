/**
 * @file src/ai/services/AiIndexGuard.ts
 * @description Implements ai index guard AI service logic, coordinating retrieval, generation, scoring, and guardrails used by TF-A assistant features.
 */
import mongoose from "mongoose";
import logger from "../../utils/logger";

const REQUIRED_VECTOR_INDEX = "ai_documents_vector";
const COLLECTION_NAME = "aidocuments";

export default class AiIndexGuard {
    /**
 * @description Handles vector index for service orchestration.
 * @returns Completes after applying side effects for this routine.
 */
static async assertVectorIndex(): Promise<void> {
    const db = mongoose.connection.db;

    if (!db) {
      logger.error("[AI] MongoDB connection not initialized");
      process.exit(1);
    }

    let indexes: any[];

    try {
      indexes = await db
        .collection(COLLECTION_NAME)
        .listSearchIndexes()
        .toArray();
    } catch (err) {
      logger.error(
        "[AI] Failed to list Atlas Search indexes. Are you running on MongoDB Atlas?",
        err,
      );
      process.exit(1);
      return;
    }

    const exists = indexes.some(
      (idx: any) => idx.name === REQUIRED_VECTOR_INDEX,
    );

    if (!exists) {
      logger.error(
        `[AI] Missing MongoDB Atlas Vector Search index: ${REQUIRED_VECTOR_INDEX}`,
      );
      logger.error(
        `[AI] Create it in Atlas → Database → Search Indexes before starting the bot`,
      );
      process.exit(1);
    }

    logger.info("[AI] Vector search index verified");
  }
}
