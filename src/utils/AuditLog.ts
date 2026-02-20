/**
 * @file src/utils/AuditLog.ts
 * @description Provides reusable audit log utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { Schema, model } from "mongoose";
import logger from "./logger";

type AuditAction =
  | "eid_generated"
  | "eid_spoofed"
  | "exam_graded"
  | "document_ingested"
  | "conversation_cleared"
  | "admin_action";

interface AuditEntry {
  userId: string;
  action: AuditAction;
  guildId?: string;
  channelId?: string;
  metadata: Record<string, any>;
  ipAddress?: string;
}

const AuditLogSchema = new Schema<AuditEntry>(
  {
    userId: { type: String, required: true, index: true },
    action: { type: String, required: true, index: true },
    guildId: { type: String, index: true },
    channelId: { type: String },
    metadata: { type: Object, required: true },
    ipAddress: { type: String },
  },
  { timestamps: true, versionKey: false },
);

AuditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 60 * 60 });

const AuditLogModel = model<AuditEntry>("AuditLog", AuditLogSchema);

export class AuditLog {
    /**
 * @description Logs logic for shared utility behavior.
 * @param userId - Input user id required to record the operation.
 * @param action - Input action required to record the operation.
 * @param metadata - Input metadata required to record the operation.
 * @param guildId - Input guild id required to record the operation.
 * @param channelId - Input channel id required to record the operation.
 * @returns Completes after applying side effects for this routine.
 */
static async log(
    userId: string,
    action: AuditAction,
    metadata: Record<string, any>,
    guildId?: string,
    channelId?: string,
  ): Promise<void> {
    try {
      await AuditLogModel.create({
        userId,
        action,
        guildId,
        channelId,
        metadata,
      });

      logger.info(`[Audit] ${action} by user ${userId}`, metadata);
    } catch (err) {
      logger.error("[Audit] Failed to create log entry", err);
    }
  }

    /**
 * @description Retrieves user logs for shared utility behavior.
 * @param userId - Input user id required to retrieve the required data.
 * @param limit - Input limit required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
static async getUserLogs(userId: string, limit: number = 50): Promise<any[]> {
    return AuditLogModel.find({ userId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  }

    /**
 * @description Retrieves guild logs for shared utility behavior.
 * @param guildId - Input guild id required to retrieve the required data.
 * @param limit - Input limit required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
static async getGuildLogs(guildId: string, limit: number = 100): Promise<any[]> {
    return AuditLogModel.find({ guildId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  }

    /**
 * @description Handles logic for shared utility behavior.
 * @param filters - Input filters required to run this routine.
 * @param limit - Input limit required to run this routine.
 * @returns Resolves when the routine has finished.
 */
static async search(
    filters: {
      userId?: string;
      guildId?: string;
      action?: AuditAction;
      startDate?: Date;
      endDate?: Date;
    },
    limit: number = 100,
  ): Promise<any[]> {
    const query: any = {};

    if (filters.userId) query.userId = filters.userId;
    if (filters.guildId) query.guildId = filters.guildId;
    if (filters.action) query.action = filters.action;

    if (filters.startDate || filters.endDate) {
      query.createdAt = {};
      if (filters.startDate) query.createdAt.$gte = filters.startDate;
      if (filters.endDate) query.createdAt.$lte = filters.endDate;
    }

    return AuditLogModel.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  }
}

export default AuditLog;
