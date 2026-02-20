/**
 * @file src/ai/models/aiDocument.models.ts
 * @description Defines the ai document models persistence model for AI-related state and history used by TF-A assistant workflows.
 */
// src/ai/models/aiDocument.models.ts
import { Schema, model, Document } from "mongoose";

export interface AiDocumentEntity extends Document {
  title: string;
  content: string;
  source?: string;
  tags: string[];
  embedding: number[];
}

const AiDocumentSchema = new Schema<AiDocumentEntity>(
  {
    title: { type: String, required: true },
    content: { type: String, required: true },
    source: { type: String },
    tags: { type: [String], default: [] },
    embedding: { type: [Number], required: true },
  },
  { timestamps: true, versionKey: false },
);

/**
 * NOTE:
 * Vector indexes CANNOT be created via Mongoose.
 * This collection REQUIRES an Atlas Vector Search index named:
 *
 *   ai_documents_vector
 *
 * The application will refuse to start if it is missing.
 */

// Add a text index for $text queries
AiDocumentSchema.index({ content: "text", title: "text" });

export default model<AiDocumentEntity>("AiDocument", AiDocumentSchema);
