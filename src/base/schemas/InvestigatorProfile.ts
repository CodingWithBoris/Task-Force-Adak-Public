import { Schema, model, Document } from "mongoose";

export interface IInvestigatorProfile extends Document {
  discordId: string;
  emails: string[];
  createdAt: Date;
  updatedAt: Date;
}

const InvestigatorProfileSchema = new Schema<IInvestigatorProfile>(
  {
    discordId: { type: String, required: true, unique: true, index: true },
    emails: { type: [String], default: [] },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export default model<IInvestigatorProfile>("InvestigatorProfile", InvestigatorProfileSchema);
