/**
 * @file src/base/schemas/ConfigSection.ts
 * @description Defines the config section Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import mongoose, { Schema, Document } from "mongoose";

export interface ConfigSectionDocument extends Document {
  _id: string;
  data: Record<string, any>;
  updatedAt: Date;
}

const ConfigSectionSchema = new Schema<ConfigSectionDocument>(
  {
    _id: { type: String, required: true },
    data: { type: Schema.Types.Mixed, required: true },
    updatedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

ConfigSectionSchema.pre("save", function (next) {
  this.updatedAt = new Date();
  next();
});

export default mongoose.model<ConfigSectionDocument>(
  "ConfigSection",
  ConfigSectionSchema,
  "config_sections"
);
