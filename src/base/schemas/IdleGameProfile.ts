/**
 * @file src/base/schemas/IdleGameProfile.ts
 * @description Defines the idle game profile Mongoose schema/model with persisted fields, defaults, and structure required by TF-A game workflows.
 */
import { Document, Schema, model } from "mongoose";

export interface IIdleGameProfile extends Document {
  guildId: string;
  userId: string;
  credits: number;
  manpower: number;
  supplies: number;
  intel: number;
  fuel: number;
  morale: number;
  recruitmentLevel: number;
  trainingLevel: number;
  logisticsLevel: number;
  upgradeLevels: Map<string, number>;
  companyTiers: Map<string, number>;
  platoonLevels: Map<string, number>;
  departmentTiers: Map<string, number>;
  subDepartmentTiers: Map<string, number>;
  activeEventKey?: string | null;
  activeEventEndsAt?: Date | null;
  lastEventRollAt?: Date | null;
  rebirths: number;
  ascensions: number;
  ascensionShards: number;
  currentRunSpent: number;
  compactNumbers: boolean;
  confirmResets: boolean;
  showUpgradeDescriptions: boolean;
  totalEarned: number;
  totalSpent: number;
  lastTickAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const IdleGameProfileSchema = new Schema<IIdleGameProfile>(
  {
    guildId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    credits: { type: Number, default: 0 },
    manpower: { type: Number, default: 25 },
    supplies: { type: Number, default: 25 },
    intel: { type: Number, default: 15 },
    fuel: { type: Number, default: 15 },
    morale: { type: Number, default: 0 },
    recruitmentLevel: { type: Number, default: 0 },
    trainingLevel: { type: Number, default: 0 },
    logisticsLevel: { type: Number, default: 0 },
    upgradeLevels: { type: Map, of: Number, default: {} },
    companyTiers: { type: Map, of: Number, default: {} },
    platoonLevels: { type: Map, of: Number, default: {} },
    departmentTiers: { type: Map, of: Number, default: {} },
    subDepartmentTiers: { type: Map, of: Number, default: {} },
    activeEventKey: { type: String, default: null },
    activeEventEndsAt: { type: Date, default: null },
    lastEventRollAt: { type: Date, default: null },
    rebirths: { type: Number, default: 0 },
    ascensions: { type: Number, default: 0 },
    ascensionShards: { type: Number, default: 0 },
    currentRunSpent: { type: Number, default: 0 },
    compactNumbers: { type: Boolean, default: true },
    confirmResets: { type: Boolean, default: true },
    showUpgradeDescriptions: { type: Boolean, default: true },
    totalEarned: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
    lastTickAt: { type: Date, default: () => new Date() },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

IdleGameProfileSchema.index({ guildId: 1, userId: 1 }, { unique: true });
IdleGameProfileSchema.index({ guildId: 1, totalEarned: -1 });

export default model<IIdleGameProfile>("IdleGameProfile", IdleGameProfileSchema);
