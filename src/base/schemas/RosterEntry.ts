/**
 * @file src/base/schemas/RosterEntry.ts
 * @description Defines the roster entry Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface IRosterEntry extends Document {
  displayName: string;
  discordTag: string;
  discordId: string;
  robloxId?: string;
  company: string;
  platoon: string;
  rank: string;
  role: string;
  class: string;
  canBePromoted: boolean;
  promoLockedUntil?: Date;
  lastEvent?: Date;
  lastSeen?: Date;
  notes?: string;
  promotionNotes?: string;
  timezone?: string;
  timezoneOffsetMinutes?: number;
  timezoneUpdatedAt?: Date;
  promotionDates: Map<string, Date>;
  createdAt: Date;
  updatedAt: Date;

  // Virtuals
  daysSinceLastPromotion: number;
  promotionEligibility: string;
}

const RosterEntrySchema = new Schema<IRosterEntry>(
  {
    displayName: { type: String, required: true },
    discordTag: { type: String, required: true },
    discordId: { type: String, required: true, unique: true, index: true },
    robloxId: { type: String, default: "" },
    company: { type: String, required: true },
    platoon: { type: String, required: true },
    rank: { type: String, required: true },
    role: { type: String, required: true },
    class: { type: String, required: true },
    canBePromoted: { type: Boolean, default: true },
    promoLockedUntil: { type: Date },
    lastEvent: { type: Date },
    lastSeen: { type: Date },
    notes: { type: String },
    promotionNotes: { type: String },
    timezone: { type: String },
    timezoneOffsetMinutes: { type: Number },
    timezoneUpdatedAt: { type: Date },
    promotionDates: {
      type: Map,
      of: Date,
      default: () => new Map<string, Date>(),
    },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Calculate days since last promotion
RosterEntrySchema.virtual("daysSinceLastPromotion").get(function(this: IRosterEntry) {
  const dates = Array.from(this.promotionDates.values());
  if (!dates.length) return 0;
  const last = dates.reduce((a, b) => (a > b ? a : b));
  return Math.floor((Date.now() - last.getTime()) / (1000 * 60 * 60 * 24));
});

// Determine eligibility
RosterEntrySchema.virtual("promotionEligibility").get(function(this: IRosterEntry) {
  const now = new Date();
  // Lock override
  if (this.promoLockedUntil && this.promoLockedUntil > now) {
    return "No";
  }
  if (!this.canBePromoted) {
    return "No";
  }
  const cooldown = 7;
  const days = (this as any).daysSinceLastPromotion as number;
  if (days < cooldown) {
    return `Less than ${cooldown} days since last promo`;
  }
  return "Yes";
});

export default model<IRosterEntry>("RosterEntry", RosterEntrySchema);
