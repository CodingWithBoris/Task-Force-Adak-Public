/**
 * @file src/base/schemas/UserTimezone.ts
 * @description Defines the user timezone Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface IUserTimezone extends Document {
  discordId: string;
  timezone: string;
  timezoneOffsetMinutes?: number;
  updatedAt: Date;
  createdAt: Date;
}

const UserTimezoneSchema = new Schema<IUserTimezone>(
  {
    discordId: { type: String, required: true, unique: true, index: true },
    timezone: { type: String, required: true },
    timezoneOffsetMinutes: { type: Number },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export default model<IUserTimezone>("UserTimezone", UserTimezoneSchema);
