/**
 * @file src/base/schemas/LoreTheater.ts
 * @description Defines the lore theater Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface ILoreTheater extends Document {
  forumChannelId: string;
  forumThreadId: string;
  title: string;
  createdById?: string;
  leadId?: string;
  memberIds: string[];
  discordNickname?: string;
  discordUsername?: string;
  factions?: string[];
  writers?: string[];
  loreVersion?: string;
  loreDate?: string;
  approvalLabel?: string;
  securityLabel?: string;
  statusLabel?: string;
  docId?: string;
  docUrl?: string;
  docTitle?: string;
  docFolderId?: string;
  panelMessageId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const LoreTheaterSchema = new Schema<ILoreTheater>(
  {
    forumChannelId: { type: String, required: true },
    forumThreadId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    createdById: { type: String },
    leadId: { type: String },
    memberIds: { type: [String], default: [] },
    discordNickname: { type: String },
    discordUsername: { type: String },
    factions: { type: [String], default: [] },
    writers: { type: [String], default: [] },
    loreVersion: { type: String },
    loreDate: { type: String },
    approvalLabel: { type: String },
    securityLabel: { type: String },
    statusLabel: { type: String },
    docId: { type: String },
    docUrl: { type: String },
    docTitle: { type: String },
    docFolderId: { type: String },
    panelMessageId: { type: String },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

LoreTheaterSchema.index({ forumChannelId: 1, forumThreadId: 1 });

export default model<ILoreTheater>("LoreTheater", LoreTheaterSchema);
