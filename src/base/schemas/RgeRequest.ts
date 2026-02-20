/**
 * @file src/base/schemas/RgeRequest.ts
 * @description Defines the rge request Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export type RgeRequestStatus =
  | "pending"
  | "accepted"
  | "hold"
  | "denied"
  | "completed"
  | "dropped";

export interface IRgeRequest extends Document {
  requestId: string;
  requesterId: string;
  requesterTag: string;
  requesterDisplayName: string;
  title: string;
  description: string;
  needs: string;
  wants: string;
  status: RgeRequestStatus;
  channelId: string;
  messageId: string;
  threadId?: string;
  forumThreadId?: string;
  acceptedById?: string;
  acceptedByTag?: string;
  createdAt: Date;
  updatedAt: Date;
}

const RgeRequestSchema = new Schema<IRgeRequest>(
  {
    requestId: { type: String, required: true, unique: true, index: true },
    requesterId: { type: String, required: true },
    requesterTag: { type: String, required: true },
    requesterDisplayName: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    needs: { type: String, required: true },
    wants: { type: String, required: true },
    status: { type: String, required: true },
    channelId: { type: String, required: true },
    messageId: { type: String, required: true },
    threadId: { type: String },
    forumThreadId: { type: String },
    acceptedById: { type: String },
    acceptedByTag: { type: String },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export default model<IRgeRequest>("RgeRequest", RgeRequestSchema);
