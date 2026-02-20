/**
 * @file src/base/schemas/GuildDailyStats.ts
 * @description Defines the guild daily stats Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface IGuildDailyStats extends Document {
  guildId: string;
  dateKey: string;
  messageCount: number;
  voiceSeconds: number;
  eventParticipants: number;
  eventCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const GuildDailyStatsSchema = new Schema<IGuildDailyStats>(
  {
    guildId: { type: String, required: true, index: true },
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

GuildDailyStatsSchema.index({ guildId: 1, dateKey: 1 }, { unique: true });

export default model<IGuildDailyStats>("GuildDailyStats", GuildDailyStatsSchema);
