/**
 * @file src/base/schemas/RepostJob.ts
 * @description Defines the repost job Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface IRepostJob extends Document {
  jobId: string;
  channelId: string;
  content: string;
  buttonLabel: string;
  messageId?: string | null;
  nextPostAt?: Date | null;
  reminderIndex?: number;
  createdAt: Date;
  updatedAt: Date;
}

const RepostJobSchema = new Schema<IRepostJob>(
  {
    jobId: { type: String, required: true, unique: true, index: true },
    channelId: { type: String, required: true },
    content: { type: String, required: true },
    buttonLabel: { type: String, required: true },
    messageId: { type: String, default: null },
    nextPostAt: { type: Date, default: null },
    reminderIndex: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export default model<IRepostJob>("RepostJob", RepostJobSchema);
