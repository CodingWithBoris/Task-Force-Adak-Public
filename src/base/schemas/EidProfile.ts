/**
 * @file src/base/schemas/EidProfile.ts
 * @description Defines the eid profile Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export type EidProfileKind = "hunter" | "civi" | "opfor" | "military";
type EidCardKind = "fake" | EidProfileKind;

export interface IEidProfileData {
  firstName: string;
  lastName: string;
  photoUrl: string;
  lastEid?: {
    number: string;
    kind: EidCardKind;
    companyName: string;
    paygrade: string;
    rankLabel: string;
    expiresAt: Date;
    holderName: string;
  } | null;
}

export interface IEidPersonaData extends IEidProfileData {
  persona: string;
  civilian?: {
    sex?: string;
    dateOfBirth?: string;
    placeOfBirth?: string;
  };
}

export interface IEidProfile extends Document {
  userId: string;
  firstName?: string;
  lastName?: string;
  photoUrl?: string;
  lastEid?: IEidProfileData["lastEid"];
  profiles?: Partial<Record<EidProfileKind, IEidProfileData>>;
  personas?: Partial<Record<EidProfileKind, Map<string, IEidPersonaData>>>;
  createdAt: Date;
  updatedAt: Date;

  fullName: string;
}

const EidProfileDataSchema = new Schema<IEidProfileData>(
  {
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    photoUrl: { type: String, required: true },
    lastEid: {
      number: { type: String },
      kind: { type: String, enum: ["fake", "hunter", "civi", "opfor", "military"] },
      companyName: { type: String },
      paygrade: { type: String },
      rankLabel: { type: String },
      expiresAt: { type: Date },
      holderName: { type: String },
    },
  },
  { _id: false }
);

const EidPersonaSchema = new Schema<IEidPersonaData>(
  {
    persona: { type: String, required: true },
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    photoUrl: { type: String, required: true },
    civilian: {
      sex: { type: String },
      dateOfBirth: { type: String },
      placeOfBirth: { type: String },
    },
    lastEid: {
      number: { type: String },
      kind: { type: String, enum: ["fake", "hunter", "civi", "opfor", "military"] },
      companyName: { type: String },
      paygrade: { type: String },
      rankLabel: { type: String },
      expiresAt: { type: Date },
      holderName: { type: String },
    },
  },
  { _id: false }
);

const EidProfileSchema = new Schema<IEidProfile>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    // Legacy single-profile fields (kept optional for backward compatibility)
    firstName: { type: String },
    lastName: { type: String },
    photoUrl: { type: String },
    lastEid: {
      number: { type: String },
      kind: { type: String, enum: ["fake", "hunter", "civi", "opfor", "military"] },
      companyName: { type: String },
      paygrade: { type: String },
      rankLabel: { type: String },
      expiresAt: { type: Date },
      holderName: { type: String },
    },
    profiles: {
      military: { type: EidProfileDataSchema, default: undefined },
      civi: { type: EidProfileDataSchema, default: undefined },
      hunter: { type: EidProfileDataSchema, default: undefined },
      opfor: { type: EidProfileDataSchema, default: undefined },
    },
    personas: {
      military: { type: Map, of: EidPersonaSchema, default: undefined },
      civi: { type: Map, of: EidPersonaSchema, default: undefined },
      hunter: { type: Map, of: EidPersonaSchema, default: undefined },
      opfor: { type: Map, of: EidPersonaSchema, default: undefined },
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

EidProfileSchema.virtual("fullName").get(function (this: IEidProfile) {
  const first = this.firstName ?? "";
  const last = this.lastName ?? "";
  return `${first} ${last}`.trim();
});

export default model<IEidProfile>("EidProfile", EidProfileSchema);
