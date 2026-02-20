/**
 * @file src/scripts/backfillDailyStats.ts
 * @description Provides the backfill daily stats maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import mongoose from "mongoose";
import GuildStatsModel from "../base/schemas/GuildStats";
import UserStatsModel from "../base/schemas/UserStats";
import GuildDailyStatsModel from "../base/schemas/GuildDailyStats";
import UserDailyStatsModel from "../base/schemas/UserDailyStats";
import StatisticsService from "../base/services/StatisticsService";
import IConfig from "../base/interfaces/IConfig";
import logger from "../utils/logger";
import { loadConfig } from "../utils/configLoader";

const config: IConfig = loadConfig();
const args = process.argv.slice(2);

/**
 * @description Retrieves arg value for maintenance script execution.
 * @param flag - Input flag required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getArgValue(flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1) return undefined;
  return args[idx + 1];
}

const FORCE = args.includes("--force");
const ALL_TIME = args.includes("--all-time");
const SINCE_RAW = getArgValue("--since");
const RANGE_DAYS = Math.min(3650, Math.max(7, Number(getArgValue("--days")) || 30));

type CountBuckets = {
  daily: number;
  weekly: number;
  monthly: number;
};

/**
 * @description Retrieves utc date for maintenance script execution.
 * @param date - Input date required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getUTCDate(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

/**
 * @description Builds date list for maintenance script execution.
 * @param days - Input days required to build the required output.
 * @param end - Input end required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildDateList(days: number, end = new Date()): Date[] {
  const endDate = getUTCDate(end);
  const dates: Date[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(endDate);
    d.setUTCDate(d.getUTCDate() - i);
    dates.push(d);
  }
  return dates;
}

/**
 * @description Builds date list from for maintenance script execution.
 * @param start - Input start required to build the required output.
 * @param end - Input end required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildDateListFrom(start: Date, end = new Date()): Date[] {
  const startDate = getUTCDate(start);
  const endDate = getUTCDate(end);
  const dates: Date[] = [];
  const dayCount = Math.max(
    1,
    Math.ceil((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1
  );
  for (let i = 0; i < dayCount; i += 1) {
    const d = new Date(startDate);
    d.setUTCDate(d.getUTCDate() + i);
    dates.push(d);
  }
  return dates;
}

/**
 * @description Parses since date for maintenance script execution.
 * @param value - Input value required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
function parseSinceDate(value?: string): Date | null {
  if (!value) return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null;
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * @description Handles logic for maintenance script execution.
 * @param total - Input total required to run this routine.
 * @param slots - Input slots required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function distribute(total: number, slots: number): number[] {
  if (!Number.isFinite(total) || total <= 0 || slots <= 0) return Array(slots).fill(0);
  const base = Math.floor(total / slots);
  let remainder = total - base * slots;
  const values = Array(slots).fill(base);
  for (let i = slots - 1; i >= 0 && remainder > 0; i -= 1) {
    values[i] += 1;
    remainder -= 1;
  }
  return values;
}

/**
 * @description Builds series from total for maintenance script execution.
 * @param dateList - Input date list required to build the required output.
 * @param total - Input total required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildSeriesFromTotal(dateList: Date[], total: number): Map<string, number> {
  const values = distribute(total, dateList.length);
  const map = new Map<string, number>();
  dateList.forEach((date, idx) => {
    map.set(StatisticsService.getDayKey(date), values[idx] ?? 0);
  });
  return map;
}

/**
 * @description Builds series from counts for maintenance script execution.
 * @param dateList - Input date list required to build the required output.
 * @param counts - Input counts required to build the required output.
 * @param dayKey - Input day key required to build the required output.
 * @param weekKey - Input week key required to build the required output.
 * @param monthKey - Input month key required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildSeriesFromCounts(
  dateList: Date[],
  counts: CountBuckets,
  dayKey: string,
  weekKey: string,
  monthKey: string
): Map<string, number> {
  const keys = dateList.map((d) => StatisticsService.getDayKey(d));
  const weekKeys = dateList.map((d) => StatisticsService.getWeekKey(d));
  const monthKeys = dateList.map((d) => StatisticsService.getMonthKey(d));

  const todayIndex = keys.indexOf(dayKey);
  const weekIndexes = weekKeys
    .map((key, idx) => (key === weekKey ? idx : -1))
    .filter((idx) => idx >= 0);
  const monthIndexes = monthKeys
    .map((key, idx) => (key === monthKey ? idx : -1))
    .filter((idx) => idx >= 0);

  const values = Array(keys.length).fill(0);

  const dailyValue = todayIndex >= 0 ? counts.daily : 0;
  const weeklyTotal = counts.weekly;
  const monthlyTotal = counts.monthly;

  if (todayIndex >= 0 && dailyValue > 0) {
    values[todayIndex] = dailyValue;
  }

  const remainingWeekIndexes = weekIndexes.filter((idx) => idx !== todayIndex);
  const weekRemaining = Math.max(0, weeklyTotal - dailyValue);
  const weekDistribution = distribute(weekRemaining, remainingWeekIndexes.length);
  remainingWeekIndexes.forEach((idx, i) => {
    values[idx] = weekDistribution[i];
  });

  const monthRemaining = Math.max(0, monthlyTotal - weeklyTotal);
  const monthOnlyIndexes = monthIndexes.filter((idx) => !weekIndexes.includes(idx));
  const monthDistribution = distribute(monthRemaining, monthOnlyIndexes.length);
  monthOnlyIndexes.forEach((idx, i) => {
    values[idx] = monthDistribution[i];
  });

  const map = new Map<string, number>();
  keys.forEach((key, idx) => {
    map.set(key, values[idx]);
  });
  return map;
}

/**
 * @description Builds count buckets for maintenance script execution.
 * @param daily - Input daily required to build the required output.
 * @param weekly - Input weekly required to build the required output.
 * @param monthly - Input monthly required to build the required output.
 * @param dailyKey - Input daily key required to build the required output.
 * @param weeklyKey - Input weekly key required to build the required output.
 * @param monthlyKey - Input monthly key required to build the required output.
 * @param currentDayKey - Input current day key required to build the required output.
 * @param currentWeekKey - Input current week key required to build the required output.
 * @param currentMonthKey - Input current month key required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildCountBuckets(
  daily: number | undefined,
  weekly: number | undefined,
  monthly: number | undefined,
  dailyKey: string | undefined,
  weeklyKey: string | undefined,
  monthlyKey: string | undefined,
  currentDayKey: string,
  currentWeekKey: string,
  currentMonthKey: string
): CountBuckets {
  return {
    daily: dailyKey === currentDayKey ? daily ?? 0 : 0,
    weekly: weeklyKey === currentWeekKey ? weekly ?? 0 : 0,
    monthly: monthlyKey === currentMonthKey ? monthly ?? 0 : 0,
  };
}

/**
 * @description Handles guild for maintenance script execution.
 * @param guildId - Input guild id required to run this routine.
 * @param dateList - Input date list required to run this routine.
 * @param currentDayKey - Input current day key required to run this routine.
 * @param currentWeekKey - Input current week key required to run this routine.
 * @param currentMonthKey - Input current month key required to run this routine.
 * @returns Resolves when the routine has finished.
 */
async function backfillGuild(
  guildId: string,
  dateList: Date[],
  currentDayKey: string,
  currentWeekKey: string,
  currentMonthKey: string
): Promise<number> {
  const doc = await GuildStatsModel.findOne({ guildId }).lean();
  if (!doc) return 0;

  const messageSeries = ALL_TIME
    ? buildSeriesFromTotal(dateList, doc.messageAllTime ?? 0)
    : buildSeriesFromCounts(
        dateList,
        buildCountBuckets(
          doc.messageDaily,
          doc.messageWeekly,
          doc.messageMonthly,
          doc.messageDayKey,
          doc.messageWeekKey,
          doc.messageMonthKey,
          currentDayKey,
          currentWeekKey,
          currentMonthKey
        ),
        currentDayKey,
        currentWeekKey,
        currentMonthKey
      );

  const voiceSeries = ALL_TIME
    ? buildSeriesFromTotal(dateList, doc.voiceSecondsAllTime ?? 0)
    : buildSeriesFromCounts(
        dateList,
        buildCountBuckets(
          doc.voiceSecondsDaily,
          doc.voiceSecondsWeekly,
          doc.voiceSecondsMonthly,
          doc.voiceDayKey,
          doc.voiceWeekKey,
          doc.voiceMonthKey,
          currentDayKey,
          currentWeekKey,
          currentMonthKey
        ),
        currentDayKey,
        currentWeekKey,
        currentMonthKey
      );

  const participantSeries = ALL_TIME
    ? buildSeriesFromTotal(dateList, doc.eventAllTime ?? 0)
    : buildSeriesFromCounts(
        dateList,
        buildCountBuckets(
          doc.eventDaily,
          doc.eventWeekly,
          doc.eventMonthly,
          doc.eventDayKey,
          doc.eventWeekKey,
          doc.eventMonthKey,
          currentDayKey,
          currentWeekKey,
          currentMonthKey
        ),
        currentDayKey,
        currentWeekKey,
        currentMonthKey
      );

  const eventSeries = ALL_TIME
    ? buildSeriesFromTotal(dateList, doc.eventLogAllTime ?? 0)
    : buildSeriesFromCounts(
        dateList,
        buildCountBuckets(
          doc.eventLogDaily,
          doc.eventLogWeekly,
          doc.eventLogMonthly,
          doc.eventLogDayKey,
          doc.eventLogWeekKey,
          doc.eventLogMonthKey,
          currentDayKey,
          currentWeekKey,
          currentMonthKey
        ),
        currentDayKey,
        currentWeekKey,
        currentMonthKey
      );

  const ops = dateList.map((date) => {
    const dateKey = StatisticsService.getDayKey(date);
    const update = {
      messageCount: messageSeries.get(dateKey) ?? 0,
      voiceSeconds: voiceSeries.get(dateKey) ?? 0,
      eventParticipants: participantSeries.get(dateKey) ?? 0,
      eventCount: eventSeries.get(dateKey) ?? 0,
    };
    return {
      updateOne: {
        filter: { guildId, dateKey },
        update: FORCE ? { $set: update } : { $setOnInsert: { guildId, dateKey, ...update } },
        upsert: true,
      },
    };
  });

  if (ops.length) {
    const result = await GuildDailyStatsModel.bulkWrite(ops);
    return result.upsertedCount ?? 0;
  }
  return 0;
}

/**
 * @description Handles users for maintenance script execution.
 * @param guildId - Input guild id required to run this routine.
 * @param dateList - Input date list required to run this routine.
 * @param currentDayKey - Input current day key required to run this routine.
 * @param currentWeekKey - Input current week key required to run this routine.
 * @param currentMonthKey - Input current month key required to run this routine.
 * @returns Resolves when the routine has finished.
 */
async function backfillUsers(
  guildId: string,
  dateList: Date[],
  currentDayKey: string,
  currentWeekKey: string,
  currentMonthKey: string
): Promise<number> {
  const cursor = UserStatsModel.find({ guildId }).cursor();
  let upserts = 0;
  let batch: any[] = [];

  for await (const doc of cursor) {
    const effectiveDateList = ALL_TIME && doc.createdAt
      ? buildDateListFrom(doc.createdAt, new Date())
      : dateList;

    const messageSeries = ALL_TIME
      ? buildSeriesFromTotal(effectiveDateList, doc.messageAllTime ?? 0)
      : buildSeriesFromCounts(
          effectiveDateList,
          buildCountBuckets(
            doc.messageDaily,
            doc.messageWeekly,
            doc.messageMonthly,
            doc.messageDayKey,
            doc.messageWeekKey,
            doc.messageMonthKey,
            currentDayKey,
            currentWeekKey,
            currentMonthKey
          ),
          currentDayKey,
          currentWeekKey,
          currentMonthKey
        );

    const voiceSeries = ALL_TIME
      ? buildSeriesFromTotal(effectiveDateList, doc.voiceSecondsAllTime ?? 0)
      : buildSeriesFromCounts(
          effectiveDateList,
          buildCountBuckets(
            doc.voiceSecondsDaily,
            doc.voiceSecondsWeekly,
            doc.voiceSecondsMonthly,
            doc.voiceDayKey,
            doc.voiceWeekKey,
            doc.voiceMonthKey,
            currentDayKey,
            currentWeekKey,
            currentMonthKey
          ),
          currentDayKey,
          currentWeekKey,
          currentMonthKey
        );

    const eventSeries = ALL_TIME
      ? buildSeriesFromTotal(effectiveDateList, doc.eventAllTime ?? 0)
      : buildSeriesFromCounts(
          effectiveDateList,
          buildCountBuckets(
            doc.eventDaily,
            doc.eventWeekly,
            doc.eventMonthly,
            doc.eventDayKey,
            doc.eventWeekKey,
            doc.eventMonthKey,
            currentDayKey,
            currentWeekKey,
            currentMonthKey
          ),
          currentDayKey,
          currentWeekKey,
          currentMonthKey
        );

    for (const date of effectiveDateList) {
      const dateKey = StatisticsService.getDayKey(date);
      const update = {
        messageCount: messageSeries.get(dateKey) ?? 0,
        voiceSeconds: voiceSeries.get(dateKey) ?? 0,
        eventCount: eventSeries.get(dateKey) ?? 0,
        eventParticipants: eventSeries.get(dateKey) ?? 0,
      };
      batch.push({
        updateOne: {
          filter: { guildId, userId: doc.userId, dateKey },
          update: FORCE
            ? { $set: update }
            : { $setOnInsert: { guildId, userId: doc.userId, dateKey, ...update } },
          upsert: true,
        },
      });
    }

    if (batch.length >= 1000) {
      const result = await UserDailyStatsModel.bulkWrite(batch);
      upserts += result.upsertedCount ?? 0;
      batch = [];
    }
  }

  if (batch.length) {
    const result = await UserDailyStatsModel.bulkWrite(batch);
    upserts += result.upsertedCount ?? 0;
  }

  return upserts;
}

/**
 * @description Handles logic for maintenance script execution.
 * @returns Resolves when the routine has finished.
 */
async function main() {
  const guildId = config.guildId;
  if (!guildId) {
    throw new Error("Missing config.guildId");
  }

  await mongoose.connect(config.mongoURI);
  logger.info("[StatsBackfill] Connected to MongoDB");

  const now = new Date();
  const currentDayKey = StatisticsService.getDayKey(now);
  const currentWeekKey = StatisticsService.getWeekKey(now);
  const currentMonthKey = StatisticsService.getMonthKey(now);
  const sinceDate = parseSinceDate(SINCE_RAW);
  const guildDoc = await GuildStatsModel.findOne({ guildId }).lean();
  const fallbackStart = guildDoc?.createdAt ?? now;
  const startDate = sinceDate
    ? sinceDate
    : ALL_TIME
    ? new Date(Math.min(fallbackStart.getTime(), (guildDoc?.eventFirstAt?.getTime() ?? fallbackStart.getTime())))
    : null;
  const dateList = startDate ? buildDateListFrom(startDate, now) : buildDateList(RANGE_DAYS, now);

  const guildUpserts = await backfillGuild(
    guildId,
    dateList,
    currentDayKey,
    currentWeekKey,
    currentMonthKey
  );
  const userUpserts = await backfillUsers(
    guildId,
    dateList,
    currentDayKey,
    currentWeekKey,
    currentMonthKey
  );

  logger.info(
    `[StatsBackfill] Completed. Range: ${startDate ? "all-time" : `${RANGE_DAYS} days`}.${
      SINCE_RAW ? ` Since ${SINCE_RAW}.` : ""
    } Guild upserts: ${guildUpserts}. User upserts: ${userUpserts}.`
  );

  await mongoose.disconnect();
  logger.info("[StatsBackfill] Done.");
}

main().catch((err) => {
  logger.error("[StatsBackfill] Fatal error:", err);
  process.exit(1);
});
