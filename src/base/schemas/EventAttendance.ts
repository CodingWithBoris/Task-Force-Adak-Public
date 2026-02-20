/**
 * @file src/base/schemas/EventAttendance.ts
 * @description Defines the event attendance Mongoose schema/model with persisted fields, defaults, and structure required by TF-A data workflows.
 */
import { Schema, model, Document } from "mongoose";

export interface IEventAttendance extends Document {
  customButtons: Array<{
    id: string;
    label: string;
    emoji?: string;
    enabled: boolean;
    maxSelections?: number;
    requiredRoleIds?: string[];
    userIds: string[];
  }>;
  messageId: string;
  guildId: string;
  channelId: string;
  kind: "event" | "training" | "operation" | "request" | "unknown";
  creatorUserId: string;
  announcementContent: string;
  setupThreadId?: string;
  eventTimeUnix?: number;
  reminder15SentAt?: Date;
  reminder15FallbackMessageIds?: string[];
  attendEnabled: boolean;
  attendLabel: string;
  attendEmoji?: string;
  maybeEnabled: boolean;
  maybeLabel: string;
  maybeEmoji?: string;
  unavailableEnabled: boolean;
  unavailableLabel: string;
  unavailableEmoji?: string;
  attendingUserIds: string[];
  maybeUserIds: string[];
  unavailableUserIds: string[];
  lastInteractedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const EventAttendanceSchema = new Schema<IEventAttendance>(
  {
    customButtons: {
      type: [
        new Schema(
          {
            id: { type: String, required: true },
            label: { type: String, required: true },
            emoji: { type: String, default: "" },
            enabled: { type: Boolean, default: true },
            maxSelections: { type: Number, default: null },
            requiredRoleIds: { type: [String], default: [] },
            userIds: { type: [String], default: [] },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    messageId: { type: String, required: true, unique: true, index: true },
    guildId: { type: String, default: "", index: true },
    channelId: { type: String, default: "", index: true },
    kind: { type: String, default: "unknown" },
    creatorUserId: { type: String, default: "", index: true },
    announcementContent: { type: String, default: "" },
    setupThreadId: { type: String, default: "" },
    eventTimeUnix: { type: Number, default: null, index: true },
    reminder15SentAt: { type: Date, default: null, index: true },
    reminder15FallbackMessageIds: { type: [String], default: [] },
    attendEnabled: { type: Boolean, default: true },
    attendLabel: { type: String, default: "Attending" },
    attendEmoji: { type: String, default: "" },
    maybeEnabled: { type: Boolean, default: true },
    maybeLabel: { type: String, default: "Might Make It" },
    maybeEmoji: { type: String, default: "" },
    unavailableEnabled: { type: Boolean, default: true },
    unavailableLabel: { type: String, default: "Unavailable" },
    unavailableEmoji: { type: String, default: "" },
    attendingUserIds: { type: [String], default: [] },
    maybeUserIds: { type: [String], default: [] },
    unavailableUserIds: { type: [String], default: [] },
    lastInteractedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

EventAttendanceSchema.index({ guildId: 1, channelId: 1, updatedAt: -1 });
EventAttendanceSchema.index({ eventTimeUnix: 1, reminder15SentAt: 1 });

export default model<IEventAttendance>("EventAttendance", EventAttendanceSchema);
