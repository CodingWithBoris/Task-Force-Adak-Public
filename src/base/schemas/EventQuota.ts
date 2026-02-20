/**
 * @file src/base/schemas/EventQuota.ts
 * @description Defines the event quota Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface IEventQuotaEntry extends Document {
  guildId: string;
  channelId: string;
  messageId: string;
  eventTimestamp: Date;
  hostUserId?: string;
  hostClaimedAt?: Date;
  coHostUserId?: string;
  coHostClaimedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const EventQuotaSchema = new Schema<IEventQuotaEntry>(
  {
    guildId: { type: String, required: true, index: true },
    channelId: { type: String, required: true },
    messageId: { type: String, required: true, unique: true, index: true },
    eventTimestamp: { type: Date, required: true },
    hostUserId: { type: String },
    hostClaimedAt: { type: Date },
    coHostUserId: { type: String },
    coHostClaimedAt: { type: Date },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

EventQuotaSchema.index({ guildId: 1, eventTimestamp: 1 });
EventQuotaSchema.index({ hostUserId: 1, eventTimestamp: 1 });
EventQuotaSchema.index({ coHostUserId: 1, eventTimestamp: 1 });

export default model<IEventQuotaEntry>("EventQuota", EventQuotaSchema);
