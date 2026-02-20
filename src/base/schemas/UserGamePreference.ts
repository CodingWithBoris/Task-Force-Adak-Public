/**
 * @file src/base/schemas/UserGamePreference.ts
 * @description Defines the user game preference Mongoose schema/model with persisted fields, defaults, and structure required by TF-A game accessibility workflows.
 */
import { Document, Schema, model } from "mongoose";

export interface IUserGamePreference extends Document {
  discordId: string;
  colorBlindMode: boolean;
  updatedAt: Date;
  createdAt: Date;
}

const UserGamePreferenceSchema = new Schema<IUserGamePreference>(
  {
    discordId: { type: String, required: true, unique: true, index: true },
    colorBlindMode: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export default model<IUserGamePreference>("UserGamePreference", UserGamePreferenceSchema);
