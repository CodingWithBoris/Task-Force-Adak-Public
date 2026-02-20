/**
 * @file src/utils/MetricsService.ts
 * @description Provides reusable metrics service utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { Schema, model } from "mongoose";
import logger from "./logger";

interface MetricEntry {
  service: string;
  action: string;
  userId?: string;
  guildId?: string;
  latencyMs?: number;
  tokens?: number;
  cost?: number;
  success: boolean;
  error?: string;
  metadata?: Record<string, any>;
}

const MetricSchema = new Schema<MetricEntry>(
  {
    service: { type: String, required: true, index: true },
    action: { type: String, required: true, index: true },
    userId: { type: String, index: true },
    guildId: { type: String, index: true },
    latencyMs: { type: Number },
    tokens: { type: Number },
    cost: { type: Number },
    success: { type: Boolean, required: true, index: true },
    error: { type: String },
    metadata: { type: Object },
  },
  { timestamps: true, versionKey: false },
);

MetricSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

const MetricModel = model<MetricEntry>("Metric", MetricSchema);

export class MetricsService {
    /**
 * @description Handles ai request for shared utility behavior.
 * @param service - Input service required to run this routine.
 * @param userId - Input user id required to run this routine.
 * @param latencyMs - Input latency ms required to run this routine.
 * @param tokens - Input tokens required to run this routine.
 * @param success - Input success required to run this routine.
 * @param error - Input error required to run this routine.
 * @param guildId - Input guild id required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
static async trackAiRequest(
    service: string,
    userId: string,
    latencyMs: number,
    tokens: number,
    success: boolean,
    error?: string,
    guildId?: string,
  ): Promise<void> {
    try {
      const cost = this.estimateCost(service, tokens);

      await MetricModel.create({
        service,
        action: "ai_request",
        userId,
        guildId,
        latencyMs,
        tokens,
        cost,
        success,
        error,
      });
    } catch (err) {
      logger.error("[Metrics] Failed to track AI request", err);
    }
  }

    /**
 * @description Handles eid generation for shared utility behavior.
 * @param userId - Input user id required to run this routine.
 * @param kind - Input kind required to run this routine.
 * @param success - Input success required to run this routine.
 * @param guildId - Input guild id required to run this routine.
 * @param error - Input error required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
static async trackEidGeneration(
    userId: string,
    kind: string,
    success: boolean,
    guildId?: string,
    error?: string,
  ): Promise<void> {
    try {
      await MetricModel.create({
        service: "eid",
        action: "generate",
        userId,
        guildId,
        success,
        error,
        metadata: { kind },
      });
    } catch (err) {
      logger.error("[Metrics] Failed to track EID generation", err);
    }
  }

    /**
 * @description Handles exam grade for shared utility behavior.
 * @param userId - Input user id required to run this routine.
 * @param examType - Input exam type required to run this routine.
 * @param score - Input score required to run this routine.
 * @param latencyMs - Input latency ms required to run this routine.
 * @param tokens - Input tokens required to run this routine.
 * @param guildId - Input guild id required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
static async trackExamGrade(
    userId: string,
    examType: string,
    score: number,
    latencyMs: number,
    tokens: number,
    guildId?: string,
  ): Promise<void> {
    try {
      const cost = this.estimateCost("exam_grader", tokens);

      await MetricModel.create({
        service: "exam_grader",
        action: "grade",
        userId,
        guildId,
        latencyMs,
        tokens,
        cost,
        success: true,
        metadata: { examType, score },
      });
    } catch (err) {
      logger.error("[Metrics] Failed to track exam grade", err);
    }
  }

    /**
 * @description Retrieves summary for shared utility behavior.
 * @param service - Input service required to retrieve the required data.
 * @param startDate - Input start date required to retrieve the required data.
 * @param endDate - Input end date required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
static async getSummary(
    service?: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<any> {
    const match: any = {};

    if (service) match.service = service;
    if (startDate || endDate) {
      match.createdAt = {};
      if (startDate) match.createdAt.$gte = startDate;
      if (endDate) match.createdAt.$lte = endDate;
    }

    const summary = await MetricModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: "$service",
          totalRequests: { $sum: 1 },
          successfulRequests: {
            $sum: { $cond: ["$success", 1, 0] },
          },
          failedRequests: {
            $sum: { $cond: ["$success", 0, 1] },
          },
          avgLatencyMs: { $avg: "$latencyMs" },
          totalTokens: { $sum: "$tokens" },
          totalCost: { $sum: "$cost" },
          uniqueUsers: { $addToSet: "$userId" },
        },
      },
      {
        $project: {
          service: "$_id",
          totalRequests: 1,
          successfulRequests: 1,
          failedRequests: 1,
          successRate: {
            $multiply: [
              { $divide: ["$successfulRequests", "$totalRequests"] },
              100,
            ],
          },
          avgLatencyMs: { $round: ["$avgLatencyMs", 2] },
          totalTokens: 1,
          totalCost: { $round: ["$totalCost", 2] },
          uniqueUsers: { $size: "$uniqueUsers" },
        },
      },
    ]);

    return summary;
  }

    /**
 * @description Handles cost for shared utility behavior.
 * @param service - Input service required to run this routine.
 * @param tokens - Input tokens required to run this routine.
 * @returns Returns the computed result for this routine.
 */
private static estimateCost(service: string, tokens: number): number {
    const prices: Record<string, { input: number; output: number }> = {
      "gpt-4-turbo": { input: 0.01 / 1000, output: 0.03 / 1000 },
      "gpt-3.5-turbo": { input: 0.0005 / 1000, output: 0.0015 / 1000 },
      "text-embedding-3-small": { input: 0.00002 / 1000, output: 0 },
    };

    const price = prices[service] || prices["gpt-4-turbo"];
    return (tokens / 2) * (price.input + price.output);
  }
}

export default MetricsService;
