/**
 * @file src/base/schemas/GuildStats.ts
 * @description Defines the guild stats Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface IGuildStats extends Document {
  guildId: string;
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
  eventLogAllTime: number;
  eventLogDaily: number;
  eventLogWeekly: number;
  eventLogMonthly: number;
  eventLogDayKey: string;
  eventLogWeekKey: string;
  eventLogMonthKey: string;
  eventFirstAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const GuildStatsSchema = new Schema<IGuildStats>(
  {
    guildId: { type: String, required: true, unique: true, index: true },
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
    eventLogAllTime: { type: Number, default: 0 },
    eventLogDaily: { type: Number, default: 0 },
    eventLogWeekly: { type: Number, default: 0 },
    eventLogMonthly: { type: Number, default: 0 },
    eventLogDayKey: { type: String, default: "" },
    eventLogWeekKey: { type: String, default: "" },
    eventLogMonthKey: { type: String, default: "" },
    eventFirstAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export default model<IGuildStats>("GuildStats", GuildStatsSchema);
