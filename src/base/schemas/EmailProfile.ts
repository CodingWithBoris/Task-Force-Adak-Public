/**
 * @file src/base/schemas/EmailProfile.ts
 * @description Unified email profile schema used for storing email addresses for various roles (investigators, lore ops, etc.).
 */
import { Schema, model, Document } from "mongoose";

export type EmailProfileCategory = "investigator" | "lore" | "other";

export interface IEmailProfile extends Document {
  discordId: string;
  emails: string[];
  category?: EmailProfileCategory;
  source?: string;
  createdAt: Date;
  updatedAt: Date;
}

const EmailProfileSchema = new Schema<IEmailProfile>(
  {
    discordId: { type: String, required: true, unique: true, index: true },
    emails: { type: [String], default: [] },
    category: { type: String },
    source: { type: String },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export default model<IEmailProfile>("EmailProfile", EmailProfileSchema);
