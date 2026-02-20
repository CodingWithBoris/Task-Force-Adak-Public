/**
 * @file src/base/schemas/OfficerDocument.ts
 * @description Defines the officer document Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export type OfficerDocumentSection = "training" | "event" | "company" | "other";

export interface IOfficerDocument extends Document {
  section: OfficerDocumentSection;
  title: string;
  description: string;
  link: string;
  createdAt: Date;
  updatedAt: Date;
}

const OfficerDocumentSchema = new Schema<IOfficerDocument>(
  {
    section: { type: String, required: true, index: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    link: { type: String, required: true },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

OfficerDocumentSchema.index({ section: 1, createdAt: -1 });

export default model<IOfficerDocument>("OfficerDocument", OfficerDocumentSchema);
