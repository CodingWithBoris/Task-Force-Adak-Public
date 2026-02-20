/**
 * @file src/base/schemas/StickerCounter.ts
 * @description Defines the sticker counter Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface IStickerCounter extends Document {
  guildId: string;
  channelId: string;
  stickerId: string;
  count: number;
  messageId?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const StickerCounterSchema = new Schema<IStickerCounter>(
  {
    guildId: { type: String, required: true, index: true },
    channelId: { type: String, required: true },
    stickerId: { type: String, required: true },
    count: { type: Number, default: 0 },
    messageId: { type: String, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

StickerCounterSchema.index({ guildId: 1, channelId: 1, stickerId: 1 }, { unique: true });

export default model<IStickerCounter>("StickerCounter", StickerCounterSchema);
