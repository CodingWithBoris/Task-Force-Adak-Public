/**
 * @file src/base/services/StatisticsService.ts
 * @description Provides the statistics service service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import { VoiceState } from "discord.js";
import CustomClient from "../classes/CustomClient";
import GuildStatsModel from "../schemas/GuildStats";
import UserStatsModel from "../schemas/UserStats";
import GuildDailyStatsModel from "../schemas/GuildDailyStats";
import UserDailyStatsModel from "../schemas/UserDailyStats";
import logger from "../../utils/logger";

export type StatsTimeframe = "daily" | "weekly" | "monthly" | "alltime";
export type StatsMode = "messages" | "voice" | "events" | "average" | "all";

/**
 * @description Retrieves day key for service orchestration.
 * @param date - Input date required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * @description Retrieves week key for service orchestration.
 * @param date - Input date required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getWeekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

/**
 * @description Retrieves month key for service orchestration.
 * @param date - Input date required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getMonthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default class StatisticsService {
  private static voiceReconcileTimer: NodeJS.Timeout | null = null;
    /**
 * @description Retrieves day key for service orchestration.
 * @param date - Input date required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
public static getDayKey(date = new Date()): string {
    return getDayKey(date);
  }

    /**
 * @description Retrieves week key for service orchestration.
 * @param date - Input date required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
public static getWeekKey(date = new Date()): string {
    return getWeekKey(date);
  }

    /**
 * @description Retrieves month key for service orchestration.
 * @param date - Input date required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
public static getMonthKey(date = new Date()): string {
    return getMonthKey(date);
  }

    /**
 * @description Handles message for service orchestration.
 * @param guildId - Input guild id required to run this routine.
 * @param userId - Input user id required to run this routine.
 * @param now - Input now required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
public static async recordMessage(
    guildId: string,
    userId: string,
    now = new Date()
  ): Promise<void> {
    const dayKey = getDayKey(now);
    const weekKey = getWeekKey(now);
    const monthKey = getMonthKey(now);

    const userPipeline = [
      {
        $set: {
          guildId,
          userId,
          messageDayKey: dayKey,
          messageWeekKey: weekKey,
          messageMonthKey: monthKey,
          messageDaily: {
            $cond: [
              { $eq: ["$messageDayKey", dayKey] },
              { $ifNull: ["$messageDaily", 0] },
              0,
            ],
          },
          messageWeekly: {
            $cond: [
              { $eq: ["$messageWeekKey", weekKey] },
              { $ifNull: ["$messageWeekly", 0] },
              0,
            ],
          },
          messageMonthly: {
            $cond: [
              { $eq: ["$messageMonthKey", monthKey] },
              { $ifNull: ["$messageMonthly", 0] },
              0,
            ],
          },
          messageAllTime: { $ifNull: ["$messageAllTime", 0] },
        },
      },
      {
        $set: {
          messageDaily: { $add: ["$messageDaily", 1] },
          messageWeekly: { $add: ["$messageWeekly", 1] },
          messageMonthly: { $add: ["$messageMonthly", 1] },
          messageAllTime: { $add: ["$messageAllTime", 1] },
        },
      },
    ];

    const guildPipeline = [
      {
        $set: {
          guildId,
          messageDayKey: dayKey,
          messageWeekKey: weekKey,
          messageMonthKey: monthKey,
          messageDaily: {
            $cond: [
              { $eq: ["$messageDayKey", dayKey] },
              { $ifNull: ["$messageDaily", 0] },
              0,
            ],
          },
          messageWeekly: {
            $cond: [
              { $eq: ["$messageWeekKey", weekKey] },
              { $ifNull: ["$messageWeekly", 0] },
              0,
            ],
          },
          messageMonthly: {
            $cond: [
              { $eq: ["$messageMonthKey", monthKey] },
              { $ifNull: ["$messageMonthly", 0] },
              0,
            ],
          },
          messageAllTime: { $ifNull: ["$messageAllTime", 0] },
        },
      },
      {
        $set: {
          messageDaily: { $add: ["$messageDaily", 1] },
          messageWeekly: { $add: ["$messageWeekly", 1] },
          messageMonthly: { $add: ["$messageMonthly", 1] },
          messageAllTime: { $add: ["$messageAllTime", 1] },
        },
      },
    ];

    await Promise.all([
      UserStatsModel.updateOne({ guildId, userId }, userPipeline as any, { upsert: true }),
      GuildStatsModel.updateOne({ guildId }, guildPipeline as any, { upsert: true }),
      UserDailyStatsModel.updateOne(
        { guildId, userId, dateKey: dayKey },
        { $inc: { messageCount: 1 } },
        { upsert: true }
      ),
      GuildDailyStatsModel.updateOne(
        { guildId, dateKey: dayKey },
        { $inc: { messageCount: 1 } },
        { upsert: true }
      ),
    ]);
  }

    /**
 * @description Handles voice join for service orchestration.
 * @param guildId - Input guild id required to run this routine.
 * @param userId - Input user id required to run this routine.
 * @param channelId - Input channel id required to run this routine.
 * @param now - Input now required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
public static async recordVoiceJoin(
    guildId: string,
    userId: string,
    channelId: string,
    now = new Date()
  ): Promise<void> {
    await UserStatsModel.updateOne(
      { guildId, userId },
      {
        $set: {
          guildId,
          userId,
          voiceSessionStartedAt: now,
          voiceSessionChannelId: channelId,
        },
      },
      { upsert: true }
    );
  }

    /**
 * @description Handles voice leave for service orchestration.
 * @param guildId - Input guild id required to run this routine.
 * @param userId - Input user id required to run this routine.
 * @param now - Input now required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
public static async recordVoiceLeave(
    guildId: string,
    userId: string,
    now = new Date()
  ): Promise<void> {
    const doc = await UserStatsModel.findOne(
      { guildId, userId },
      { voiceSessionStartedAt: 1 }
    ).lean();
    const startedAt = doc?.voiceSessionStartedAt;
    if (!startedAt) {
      await UserStatsModel.updateOne(
        { guildId, userId },
        { $set: { voiceSessionStartedAt: null, voiceSessionChannelId: null } }
      );
      return;
    }

    const elapsedSeconds = Math.max(
      0,
      Math.floor((now.getTime() - new Date(startedAt).getTime()) / 1000)
    );

    if (elapsedSeconds > 0) {
      await this.incrementVoiceSeconds(guildId, userId, elapsedSeconds, now);
    }

    await UserStatsModel.updateOne(
      { guildId, userId },
      { $set: { voiceSessionStartedAt: null, voiceSessionChannelId: null } }
    );
  }

    /**
 * @description Handles voice state update for service orchestration.
 * @param oldState - Input old state required to handle this routine.
 * @param newState - Input new state required to handle this routine.
 * @param now - Input now required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
public static async handleVoiceStateUpdate(
    oldState: VoiceState,
    newState: VoiceState,
    now = new Date()
  ): Promise<void> {
    const member = newState.member ?? oldState.member;
    if (!member || member.user.bot) return;

    const guildId = member.guild.id;
    const userId = member.id;
    const oldChannelId = oldState.channelId;
    const newChannelId = newState.channelId;

    if (oldChannelId === newChannelId) return;

    if (oldChannelId && !newChannelId) {
      await this.recordVoiceLeave(guildId, userId, now);
      return;
    }

    if (!oldChannelId && newChannelId) {
      await this.recordVoiceJoin(guildId, userId, newChannelId, now);
      return;
    }

    if (oldChannelId && newChannelId) {
      await this.recordVoiceLeave(guildId, userId, now);
      await this.recordVoiceJoin(guildId, userId, newChannelId, now);
    }
  }

    /**
 * @description Handles voice sessions for service orchestration.
 * @param client - Input client required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
public static async reconcileVoiceSessions(client: CustomClient): Promise<void> {
    const guildId = client.config.guildId;
    if (!guildId) return;

    try {
      const guild = await client.guilds.fetch(guildId);
      await guild.members.fetch();

      const now = new Date();
      const inVoice = new Map<string, string>();
      for (const member of guild.members.cache.values()) {
        if (member.user.bot) continue;
        const channelId = member.voice?.channelId;
        if (channelId) {
          inVoice.set(member.id, channelId);
        }
      }

      const bulkOps = Array.from(inVoice.entries()).map(([userId, channelId]) => ({
        updateOne: {
          filter: { guildId, userId },
          update: {
            $set: {
              guildId,
              userId,
              voiceSessionStartedAt: now,
              voiceSessionChannelId: channelId,
            },
          },
          upsert: true,
        },
      }));

      if (bulkOps.length) {
        await UserStatsModel.bulkWrite(bulkOps);
      }

      await UserStatsModel.updateMany(
        {
          guildId,
          voiceSessionStartedAt: { $ne: null },
          userId: { $nin: Array.from(inVoice.keys()) },
        },
        { $set: { voiceSessionStartedAt: null, voiceSessionChannelId: null } }
      );

      logger.info(`[Stats] Voice sessions reconciled. Active: ${inVoice.size}`);
    } catch (err) {
      const delayMs = getRetryDelayMs(err, 30_000);
      logger.error("[Stats] Failed to reconcile voice sessions", err);
      if (delayMs > 0) {
        if (StatisticsService.voiceReconcileTimer) {
          clearTimeout(StatisticsService.voiceReconcileTimer);
        }
        StatisticsService.voiceReconcileTimer = setTimeout(() => {
          StatisticsService.voiceReconcileTimer = null;
          StatisticsService.reconcileVoiceSessions(client).catch(() => null);
        }, delayMs);
        logger.warn(`[Stats] Retrying voice session reconcile in ${Math.round(delayMs / 1000)}s.`);
      }
    }
  }

    /**
 * @description Handles event participants for service orchestration.
 * @param guildId - Input guild id required to run this routine.
 * @param userIds - Input user ids required to run this routine.
 * @param now - Input now required to run this routine.
 * @param eventCount - Input event count required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
public static async recordEventParticipants(
    guildId: string,
    userIds: string[],
    now = new Date(),
    eventCount = 1
  ): Promise<void> {
    const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));

    const dayKey = getDayKey(now);
    const weekKey = getWeekKey(now);
    const monthKey = getMonthKey(now);

        /**
 * @description Builds pipeline for service orchestration.
 * @param increment - Input increment required to build the required output.
 * @param userId - Input user id required to build the required output.
 * @returns Returns the computed result for this routine.
 */
const buildPipeline = (increment: number, userId?: string) => [
      {
        $set: {
          guildId,
          ...(userId ? { userId } : {}),
          eventDayKey: dayKey,
          eventWeekKey: weekKey,
          eventMonthKey: monthKey,
          eventFirstAt: { $ifNull: ["$eventFirstAt", now] },
          eventLogDayKey: dayKey,
          eventLogWeekKey: weekKey,
          eventLogMonthKey: monthKey,
          eventDaily: {
            $cond: [
              { $eq: ["$eventDayKey", dayKey] },
              { $ifNull: ["$eventDaily", 0] },
              0,
            ],
          },
          eventWeekly: {
            $cond: [
              { $eq: ["$eventWeekKey", weekKey] },
              { $ifNull: ["$eventWeekly", 0] },
              0,
            ],
          },
          eventMonthly: {
            $cond: [
              { $eq: ["$eventMonthKey", monthKey] },
              { $ifNull: ["$eventMonthly", 0] },
              0,
            ],
          },
          eventAllTime: { $ifNull: ["$eventAllTime", 0] },
          eventLogDaily: {
            $cond: [
              { $eq: ["$eventLogDayKey", dayKey] },
              { $ifNull: ["$eventLogDaily", 0] },
              0,
            ],
          },
          eventLogWeekly: {
            $cond: [
              { $eq: ["$eventLogWeekKey", weekKey] },
              { $ifNull: ["$eventLogWeekly", 0] },
              0,
            ],
          },
          eventLogMonthly: {
            $cond: [
              { $eq: ["$eventLogMonthKey", monthKey] },
              { $ifNull: ["$eventLogMonthly", 0] },
              0,
            ],
          },
          eventLogAllTime: { $ifNull: ["$eventLogAllTime", 0] },
        },
      },
      {
        $set: {
          eventDaily: { $add: ["$eventDaily", increment] },
          eventWeekly: { $add: ["$eventWeekly", increment] },
          eventMonthly: { $add: ["$eventMonthly", increment] },
          eventAllTime: { $add: ["$eventAllTime", increment] },
          eventLogDaily: { $add: ["$eventLogDaily", eventCount] },
          eventLogWeekly: { $add: ["$eventLogWeekly", eventCount] },
          eventLogMonthly: { $add: ["$eventLogMonthly", eventCount] },
          eventLogAllTime: { $add: ["$eventLogAllTime", eventCount] },
        },
      },
    ];

    if (uniqueIds.length) {
      const userOps = uniqueIds.map((userId) => ({
        updateOne: {
          filter: { guildId, userId },
          update: buildPipeline(1, userId) as any,
          upsert: true,
        },
      }));
      await UserStatsModel.bulkWrite(userOps);

      const dailyOps = uniqueIds.map((userId) => ({
        updateOne: {
          filter: { guildId, userId, dateKey: dayKey },
          update: { $inc: { eventParticipants: 1, eventCount: eventCount } },
          upsert: true,
        },
      }));
      await UserDailyStatsModel.bulkWrite(dailyOps);
    }

    await GuildStatsModel.updateOne(
      { guildId },
      buildPipeline(uniqueIds.length) as any,
      { upsert: true }
    );

    await GuildDailyStatsModel.updateOne(
      { guildId, dateKey: dayKey },
      { $inc: { eventParticipants: uniqueIds.length, eventCount: eventCount } },
      { upsert: true }
    );
  }

    /**
 * @description Handles voice seconds for service orchestration.
 * @param guildId - Input guild id required to run this routine.
 * @param userId - Input user id required to run this routine.
 * @param seconds - Input seconds required to run this routine.
 * @param now - Input now required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
private static async incrementVoiceSeconds(
    guildId: string,
    userId: string,
    seconds: number,
    now: Date
  ): Promise<void> {
    const dayKey = getDayKey(now);
    const weekKey = getWeekKey(now);
    const monthKey = getMonthKey(now);

    const userPipeline = [
      {
        $set: {
          guildId,
          userId,
          voiceDayKey: dayKey,
          voiceWeekKey: weekKey,
          voiceMonthKey: monthKey,
          voiceSecondsDaily: {
            $cond: [
              { $eq: ["$voiceDayKey", dayKey] },
              { $ifNull: ["$voiceSecondsDaily", 0] },
              0,
            ],
          },
          voiceSecondsWeekly: {
            $cond: [
              { $eq: ["$voiceWeekKey", weekKey] },
              { $ifNull: ["$voiceSecondsWeekly", 0] },
              0,
            ],
          },
          voiceSecondsMonthly: {
            $cond: [
              { $eq: ["$voiceMonthKey", monthKey] },
              { $ifNull: ["$voiceSecondsMonthly", 0] },
              0,
            ],
          },
          voiceSecondsAllTime: { $ifNull: ["$voiceSecondsAllTime", 0] },
        },
      },
      {
        $set: {
          voiceSecondsDaily: { $add: ["$voiceSecondsDaily", seconds] },
          voiceSecondsWeekly: { $add: ["$voiceSecondsWeekly", seconds] },
          voiceSecondsMonthly: { $add: ["$voiceSecondsMonthly", seconds] },
          voiceSecondsAllTime: { $add: ["$voiceSecondsAllTime", seconds] },
        },
      },
    ];

    const guildPipeline = [
      {
        $set: {
          guildId,
          voiceDayKey: dayKey,
          voiceWeekKey: weekKey,
          voiceMonthKey: monthKey,
          voiceSecondsDaily: {
            $cond: [
              { $eq: ["$voiceDayKey", dayKey] },
              { $ifNull: ["$voiceSecondsDaily", 0] },
              0,
            ],
          },
          voiceSecondsWeekly: {
            $cond: [
              { $eq: ["$voiceWeekKey", weekKey] },
              { $ifNull: ["$voiceSecondsWeekly", 0] },
              0,
            ],
          },
          voiceSecondsMonthly: {
            $cond: [
              { $eq: ["$voiceMonthKey", monthKey] },
              { $ifNull: ["$voiceSecondsMonthly", 0] },
              0,
            ],
          },
          voiceSecondsAllTime: { $ifNull: ["$voiceSecondsAllTime", 0] },
        },
      },
      {
        $set: {
          voiceSecondsDaily: { $add: ["$voiceSecondsDaily", seconds] },
          voiceSecondsWeekly: { $add: ["$voiceSecondsWeekly", seconds] },
          voiceSecondsMonthly: { $add: ["$voiceSecondsMonthly", seconds] },
          voiceSecondsAllTime: { $add: ["$voiceSecondsAllTime", seconds] },
        },
      },
    ];

    await Promise.all([
      UserStatsModel.updateOne({ guildId, userId }, userPipeline as any, { upsert: true }),
      GuildStatsModel.updateOne({ guildId }, guildPipeline as any, { upsert: true }),
      UserDailyStatsModel.updateOne(
        { guildId, userId, dateKey: dayKey },
        { $inc: { voiceSeconds: seconds } },
        { upsert: true }
      ),
      GuildDailyStatsModel.updateOne(
        { guildId, dateKey: dayKey },
        { $inc: { voiceSeconds: seconds } },
        { upsert: true }
      ),
    ]);
  }
}

/**
 * @description Retrieves retry delay ms for service orchestration.
 * @param err - Input err required to retrieve the required data.
 * @param fallbackMs - Input fallback ms required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getRetryDelayMs(err: unknown, fallbackMs: number): number {
  const anyErr = err as { name?: string; message?: string };
  if (anyErr?.name !== "GatewayRateLimitError" && !/rate limit/i.test(anyErr?.message ?? "")) {
    return 0;
  }
  const match = (anyErr?.message ?? "").match(/Retry after\s+(\d+(?:\.\d+)?)\s+seconds/i);
  if (!match) return fallbackMs;
  const seconds = Number(match[1]);
  if (!Number.isFinite(seconds)) return fallbackMs;
  return Math.max(1000, Math.round(seconds * 1000) + 500);
}
