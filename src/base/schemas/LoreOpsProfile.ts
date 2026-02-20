/**
 * @file src/base/schemas/LoreOpsProfile.ts
 * @description Defines the lore ops profile Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface ILoreOpsProfile extends Document {
  discordId: string;
  emails: string[];
  createdAt: Date;
  updatedAt: Date;
}

const LoreOpsProfileSchema = new Schema<ILoreOpsProfile>(
  {
    discordId: { type: String, required: true, unique: true, index: true },
    emails: { type: [String], default: [] },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export default model<ILoreOpsProfile>("LoreOpsProfile", LoreOpsProfileSchema);
