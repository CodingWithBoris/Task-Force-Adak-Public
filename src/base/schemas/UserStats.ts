/**
 * @file src/base/schemas/UserStats.ts
 * @description Defines the user stats Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface IUserStats extends Document {
  guildId: string;
  userId: string;
  messageAllTime: number;
  messageDaily: number;
  messageWeekly: number;
  messageMonthly: number;
  messageDayKey: string;
  messageWeekKey: string;
  messageMonthKey: string;
  voiceSecondsAllTime: number;
  voiceSecondsDaily: number;
  voiceSecondsWeekly: number;
  voiceSecondsMonthly: number;
  voiceDayKey: string;
  voiceWeekKey: string;
  voiceMonthKey: string;
  eventAllTime: number;
  eventDaily: number;
  eventWeekly: number;
  eventMonthly: number;
  eventDayKey: string;
  eventWeekKey: string;
  eventMonthKey: string;
  eventFirstAt?: Date | null;
  voiceSessionStartedAt?: Date | null;
  voiceSessionChannelId?: string | null;
  ticTacToeWins: number;
  ticTacToeLosses: number;
  ticTacToeDraws: number;
  createdAt: Date;
  updatedAt: Date;
}

const UserStatsSchema = new Schema<IUserStats>(
  {
    guildId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    messageAllTime: { type: Number, default: 0 },
    messageDaily: { type: Number, default: 0 },
    messageWeekly: { type: Number, default: 0 },
    messageMonthly: { type: Number, default: 0 },
    messageDayKey: { type: String, default: "" },
    messageWeekKey: { type: String, default: "" },
    messageMonthKey: { type: String, default: "" },
    voiceSecondsAllTime: { type: Number, default: 0 },
    voiceSecondsDaily: { type: Number, default: 0 },
    voiceSecondsWeekly: { type: Number, default: 0 },
    voiceSecondsMonthly: { type: Number, default: 0 },
    voiceDayKey: { type: String, default: "" },
    voiceWeekKey: { type: String, default: "" },
    voiceMonthKey: { type: String, default: "" },
    eventAllTime: { type: Number, default: 0 },
    eventDaily: { type: Number, default: 0 },
    eventWeekly: { type: Number, default: 0 },
    eventMonthly: { type: Number, default: 0 },
    eventDayKey: { type: String, default: "" },
    eventWeekKey: { type: String, default: "" },
    eventMonthKey: { type: String, default: "" },
    eventFirstAt: { type: Date, default: null },
    voiceSessionStartedAt: { type: Date, default: null },
    voiceSessionChannelId: { type: String, default: null },
    ticTacToeWins: { type: Number, default: 0 },
    ticTacToeLosses: { type: Number, default: 0 },
    ticTacToeDraws: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

UserStatsSchema.index({ guildId: 1, userId: 1 }, { unique: true });
UserStatsSchema.index({ guildId: 1, messageDayKey: 1, messageDaily: -1 });
UserStatsSchema.index({ guildId: 1, messageWeekKey: 1, messageWeekly: -1 });
UserStatsSchema.index({ guildId: 1, messageMonthKey: 1, messageMonthly: -1 });
UserStatsSchema.index({ guildId: 1, messageAllTime: -1 });
UserStatsSchema.index({ guildId: 1, voiceDayKey: 1, voiceSecondsDaily: -1 });
UserStatsSchema.index({ guildId: 1, voiceWeekKey: 1, voiceSecondsWeekly: -1 });
UserStatsSchema.index({ guildId: 1, voiceMonthKey: 1, voiceSecondsMonthly: -1 });
UserStatsSchema.index({ guildId: 1, voiceSecondsAllTime: -1 });
UserStatsSchema.index({ guildId: 1, eventDayKey: 1, eventDaily: -1 });
UserStatsSchema.index({ guildId: 1, eventWeekKey: 1, eventWeekly: -1 });
UserStatsSchema.index({ guildId: 1, eventMonthKey: 1, eventMonthly: -1 });
UserStatsSchema.index({ guildId: 1, eventAllTime: -1 });

export default model<IUserStats>("UserStats", UserStatsSchema);
