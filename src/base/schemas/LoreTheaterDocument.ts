/**
 * @file src/base/schemas/LoreTheaterDocument.ts
 * @description Defines the lore theater document Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface ILoreTheaterDocument extends Document {
  theaterThreadId: string;
  title: string;
  url: string;
  createdById?: string;
  createdAt: Date;
  updatedAt: Date;
}

const LoreTheaterDocumentSchema = new Schema<ILoreTheaterDocument>(
  {
    theaterThreadId: { type: String, required: true, index: true },
    title: { type: String, required: true },
    url: { type: String, required: true },
    createdById: { type: String },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

LoreTheaterDocumentSchema.index({ theaterThreadId: 1, createdAt: -1 });

export default model<ILoreTheaterDocument>("LoreTheaterDocument", LoreTheaterDocumentSchema);
