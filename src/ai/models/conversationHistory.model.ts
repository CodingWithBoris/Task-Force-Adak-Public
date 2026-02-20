/**
 * @file src/ai/models/conversationHistory.model.ts
 * @description Defines the conversation history model persistence model for AI-related state and history used by TF-A assistant workflows.
 */
import { Schema, model, Document } from "mongoose";

export type ConversationRole = "user" | "assistant";

export interface ConversationHistoryEntity extends Document {
  userId: string;
  channelId: string;
  guildId?: string;
  role: ConversationRole;
  content: string;
}

const ConversationHistorySchema = new Schema<ConversationHistoryEntity>(
  {
    userId: { type: String, required: true },
    channelId: { type: String, required: true },
    guildId: { type: String },
    role: { type: String, required: true },
    content: { type: String, required: true },
  },
  { timestamps: true, versionKey: false }
);

ConversationHistorySchema.index({ userId: 1, channelId: 1, createdAt: -1 });
ConversationHistorySchema.index({ guildId: 1, userId: 1, createdAt: -1 });
ConversationHistorySchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: 30 * 24 * 60 * 60 },
);

export default model<ConversationHistoryEntity>("ConversationHistory", ConversationHistorySchema);
