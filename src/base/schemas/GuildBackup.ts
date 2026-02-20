/**
 * @file src/base/schemas/GuildBackup.ts
 * @description Defines the guild backup Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface GuildBackupRole {
  id: string;
  name: string;
  color: number;
  hoist: boolean;
  position: number;
  permissions: string;
  managed: boolean;
  mentionable: boolean;
  unicodeEmoji?: string | null;
  iconURL?: string | null;
  tags?: Record<string, string | boolean | null> | null;
}

export interface GuildBackupOverwrite {
  id: string;
  type: number;
  allow: string;
  deny: string;
}

export interface GuildBackupChannel {
  id: string;
  name: string;
  type: number;
  typeLabel: string;
  parentId?: string | null;
  position: number;
  topic?: string | null;
  nsfw?: boolean;
  rateLimitPerUser?: number;
  bitrate?: number | null;
  userLimit?: number | null;
  rtcRegion?: string | null;
  defaultAutoArchiveDuration?: number | null;
  flags?: string | null;
  permissionOverwrites: GuildBackupOverwrite[];
}

export interface GuildBackupMember {
  id: string;
  username: string;
  tag: string;
  nickname?: string | null;
  roles: string[];
  joinedAt?: string | null;
  pending?: boolean;
  communicationDisabledUntil?: string | null;
  isBot: boolean;
}

export interface GuildBackupEmoji {
  id: string;
  name: string | null;
  animated: boolean;
  url: string;
}

export interface GuildBackupSticker {
  id: string;
  name: string;
  description?: string | null;
  tags: string;
  formatType: number;
}

export interface GuildBackupData {
  guild: {
    id: string;
    name: string;
    ownerId?: string | null;
    iconURL?: string | null;
    bannerURL?: string | null;
    description?: string | null;
    preferredLocale?: string | null;
    nsfwLevel?: number;
    verificationLevel?: number;
    defaultMessageNotifications?: number;
    explicitContentFilter?: number;
    mfaLevel?: number;
    afkChannelId?: string | null;
    afkTimeout?: number;
    systemChannelId?: string | null;
    rulesChannelId?: string | null;
    publicUpdatesChannelId?: string | null;
  };
  roles: GuildBackupRole[];
  channels: GuildBackupChannel[];
  members: GuildBackupMember[];
  emojis: GuildBackupEmoji[];
  stickers: GuildBackupSticker[];
}

export interface GuildBackupCounts {
  roles: number;
  channels: number;
  members: number;
  emojis: number;
  stickers: number;
}

export interface IGuildBackup extends Document {
  guildId: string;
  takenAt: Date;
  source: string;
  counts: GuildBackupCounts;
  data: GuildBackupData;
  createdAt: Date;
  updatedAt: Date;
}

const GuildBackupSchema = new Schema<IGuildBackup>(
  {
    guildId: { type: String, required: true, index: true },
    takenAt: { type: Date, required: true, index: true },
    source: { type: String, required: true },
    counts: { type: Schema.Types.Mixed, required: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

GuildBackupSchema.index({ guildId: 1, takenAt: -1 });

export default model<IGuildBackup>("GuildBackup", GuildBackupSchema);
