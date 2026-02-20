/**
 * @file src/base/schemas/TrainingInvestigation.ts
 * @description Training investigation schema modeled after InvestigationCase to support Training documents and forum posting workflows.
 */
import { Schema, model, Document } from "mongoose";

export type TrainingInvestigationType = "Internal" | "External";
export type TrainingInvestigationStatus =
  | "Pending"
  | "Rejected"
  | "Unclaimed"
  | "Claimed"
  | "Completed"
  | "Halted"
  | "Reported";

export interface ITrainingInvestigation extends Document {
  investigationType: TrainingInvestigationType;
  targetId: string;
  reason: string;
  requesterId?: string;
  requesterTag?: string;
  status: TrainingInvestigationStatus;
  forumChannelId?: string;
  forumThreadId?: string;
  docId?: string;
  docUrl?: string;
  investigatorIds: string[];
  lastDocHash?: string;
  lastDocText?: string;
  lastDocContentLength?: number;
  lastDocSyncAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const TrainingInvestigationSchema = new Schema<ITrainingInvestigation>(
  {
    investigationType: { type: String, required: true },
    targetId: { type: String, required: true },
    reason: { type: String, required: true },
    requesterId: { type: String },
    requesterTag: { type: String },
    status: { type: String, required: true },
    forumChannelId: { type: String },
    forumThreadId: { type: String },
    docId: { type: String },
    docUrl: { type: String },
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

export default model<ITrainingInvestigation>("TrainingInvestigation", TrainingInvestigationSchema);
