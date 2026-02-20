/**
 * @file src/base/schemas/InvestigationCase.ts
 * @description Defines the investigation case Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export type InvestigationCaseType = "External" | "Foreign";
export type InvestigationCaseStatus =
  | "Pending"
  | "Rejected"
  | "Unclaimed"
  | "Claimed"
  | "Completed"
  | "Halted"
  | "Reported";

export interface IInvestigationCase extends Document {
  caseType: InvestigationCaseType;
  targetId: string;
  reason: string;
  requesterId?: string;
  requesterTag?: string;
  discordNickname?: string;
  discordUsername?: string;
  currentFactions?: string[];
  guildIds?: string[];
  factionName?: string;
  ownerDiscordId?: string;
  ownerRobloxId?: string;
  guildId?: string;
  robloxUsername?: string;
  robloxId?: string;
  age?: string;
  allegations?: string[];
  caseVersion?: string;
  caseOpenDate?: string;
  caseApproval?: string;
  caseSecurity?: string;
  caseStatusLabel?: string;
  status: InvestigationCaseStatus;
  reviewChannelId?: string;
  reviewMessageId?: string;
  forumChannelId?: string;
  forumThreadId?: string;
  docId?: string;
  docUrl?: string;
  leadInvestigatorId?: string;
  investigatorIds: string[];
  lastDocHash?: string;
  lastDocText?: string;
  lastDocContentLength?: number;
  lastDocSyncAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const InvestigationCaseSchema = new Schema<IInvestigationCase>(
  {
    caseType: { type: String, required: true },
    targetId: { type: String, required: true },
    reason: { type: String, required: true },
    requesterId: { type: String },
    requesterTag: { type: String },
    discordNickname: { type: String },
    discordUsername: { type: String },
    currentFactions: { type: [String], default: [] },
    guildIds: { type: [String], default: [] },
    factionName: { type: String },
    ownerDiscordId: { type: String },
    ownerRobloxId: { type: String },
    guildId: { type: String },
    robloxUsername: { type: String },
    robloxId: { type: String },
    age: { type: String },
    allegations: { type: [String], default: [] },
    caseVersion: { type: String },
    caseOpenDate: { type: String },
    caseApproval: { type: String },
    caseSecurity: { type: String },
    caseStatusLabel: { type: String },
    status: { type: String, required: true },
    reviewChannelId: { type: String },
    reviewMessageId: { type: String },
    forumChannelId: { type: String },
    forumThreadId: { type: String },
    docId: { type: String },
    docUrl: { type: String },
    leadInvestigatorId: { type: String },
    investigatorIds: { type: [String], default: [] },
    lastDocHash: { type: String },
    lastDocText: { type: String },
    lastDocContentLength: { type: Number },
    lastDocSyncAt: { type: Date },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export default model<IInvestigationCase>("InvestigationCase", InvestigationCaseSchema);
