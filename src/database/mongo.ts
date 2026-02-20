/**
 * @file src/database/mongo.ts
 * @description Centralizes MongoDB connection bootstrapping and shared database initialization behavior used by the TF-A runtime.
 */
import mongoose from "mongoose";
import AiIndexGuard from "../ai/services/AiIndexGuard";

/**
 * @description Connects mongo for module execution.
 * @param uri - Input uri required to establish the connection.
 * @returns Resolves when the routine has finished.
 */
export async function connectMongo(uri: string) {
  await mongoose.connect(uri);
  await AiIndexGuard.assertVectorIndex();
}
