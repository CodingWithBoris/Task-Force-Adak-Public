/**
 * @file src/base/schemas/UserDailyStats.ts
 * @description Defines the user daily stats Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface IUserDailyStats extends Document {
  guildId: string;
  userId: string;
  dateKey: string;
  messageCount: number;
  voiceSeconds: number;
  eventParticipants: number;
  eventCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const UserDailyStatsSchema = new Schema<IUserDailyStats>(
  {
    guildId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    dateKey: { type: String, required: true, index: true },
    messageCount: { type: Number, default: 0 },
    voiceSeconds: { type: Number, default: 0 },
    eventParticipants: { type: Number, default: 0 },
    eventCount: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

UserDailyStatsSchema.index({ guildId: 1, userId: 1, dateKey: 1 }, { unique: true });

export default model<IUserDailyStats>("UserDailyStats", UserDailyStatsSchema);
