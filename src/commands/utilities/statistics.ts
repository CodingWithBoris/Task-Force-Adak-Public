/**
 * @file src/commands/utilities/statistics.ts
 * @description Implements the statistics command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ApplicationCommandOptionType,
  AttachmentBuilder,
  CacheType,
  ChatInputCommandInteraction,
  EmbedBuilder,
  User,
} from "discord.js";
import { Chart, registerables } from "chart.js";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import GuildStatsModel from "../../base/schemas/GuildStats";
import UserStatsModel from "../../base/schemas/UserStats";
import GuildDailyStatsModel from "../../base/schemas/GuildDailyStats";
import UserDailyStatsModel from "../../base/schemas/UserDailyStats";
import RosterEntryModel from "../../base/schemas/RosterEntry";
import UserTimezoneModel from "../../base/schemas/UserTimezone";
import StatisticsService, { StatsMode, StatsTimeframe } from "../../base/services/StatisticsService";
import logger from "../../utils/logger";
import { normalizeTimezoneLabel } from "../../utils/timezone";

type StatCounts = {
  daily: number;
  weekly: number;
  monthly: number;
  alltime: number;
};
type EventLogCounts = StatCounts;

/**
 * @description Formats number for command processing.
 * @param value - Input value required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

/**
 * @description Formats duration for command processing.
 * @param seconds - Input seconds required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) return `${hours}h ${minutes}m ${secs}s`;
  if (minutes > 0) return `${minutes}m ${secs}s`;
  return `${secs}s`;
}

/**
 * @description Formats average duration for command processing.
 * @param value - Input value required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatAverageDuration(value: number): string {
  return formatDuration(Math.round(value));
}

/**
 * @description Builds count lines for command processing.
 * @param counts - Input counts required to build the required output.
 * @param formatter - Input formatter required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildCountLines(counts: StatCounts, formatter: (value: number) => string): string {
  return [
    `Daily: ${formatter(counts.daily)}`,
    `Weekly: ${formatter(counts.weekly)}`,
    `Monthly: ${formatter(counts.monthly)}`,
    `All-time: ${formatter(counts.alltime)}`,
  ].join("\n");
}

/**
 * @description Builds block graph for command processing.
 * @param counts - Input counts required to build the required output.
 * @param formatter - Input formatter required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildBlockGraph(counts: StatCounts, formatter: (value: number) => string): string {
  const entries = [
    { label: "Daily", value: counts.daily },
    { label: "Weekly", value: counts.weekly },
    { label: "Monthly", value: counts.monthly },
    { label: "All-time", value: counts.alltime },
  ];

  const max = Math.max(...entries.map((entry) => entry.value));
  if (!Number.isFinite(max) || max <= 0) {
    return "```No data yet.```";
  }

  const width = 18;
  const labelWidth = Math.max(...entries.map((entry) => entry.label.length));
  const lines = entries.map((entry) => {
    const ratio = entry.value / max;
    const filled = Math.max(0, Math.round(ratio * width));
    const bar = "#".repeat(filled).padEnd(width, ".");
    const paddedLabel = entry.label.padEnd(labelWidth);
    return `${paddedLabel} | ${bar} ${formatter(entry.value)}`;
  });

  return `\`\`\`\n${lines.join("\n")}\n\`\`\``;
}

/**
 * @description Builds average lines for command processing.
 * @param counts - Input counts required to build the required output.
 * @param formatter - Input formatter required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildAverageLines(counts: StatCounts, formatter: (value: number) => string): string {
  return [
    `Avg/day (today): ${formatter(counts.daily)}`,
    `Avg/day (last 7d): ${formatter(counts.weekly)}`,
    `Avg/day (last 30d): ${formatter(counts.monthly)}`,
    `Avg/day (all-time): ${formatter(counts.alltime)}`,
  ].join("\n");
}

/**
 * @description Builds roster activity lines for command processing.
 * @param total - Input total required to build the required output.
 * @param inactiveWeek - Input inactive week required to build the required output.
 * @param inactiveMonth - Input inactive month required to build the required output.
 * @param missingLastSeen - Input missing last seen required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildRosterActivityLines(
  total: number,
  inactiveWeek: number,
  inactiveMonth: number,
  missingLastSeen: number
): string {
  return [
    `Total roster: ${formatNumber(total)}`,
    `Inactive 7+ days: ${formatNumber(inactiveWeek)}`,
    `Inactive 30+ days: ${formatNumber(inactiveMonth)}`,
    `No last seen: ${formatNumber(missingLastSeen)}`,
  ].join("\n");
}

/**
 * @description Builds timezone lines for command processing.
 * @param rosterTotal - Input roster total required to build the required output.
 * @param rosterWithTimezone - Input roster with timezone required to build the required output.
 * @param extraSaved - Input extra saved required to build the required output.
 * @param tzCounts - Input tz counts required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildTimezoneLines(
  rosterTotal: number,
  rosterWithTimezone: number,
  extraSaved: number,
  tzCounts: Map<string, number>
): string {
  const missing = Math.max(0, rosterTotal - rosterWithTimezone);
  const lines: string[] = [
    `Roster with timezone: ${formatNumber(rosterWithTimezone)} / ${formatNumber(rosterTotal)}`,
    `Roster missing timezone: ${formatNumber(missing)}`,
  ];
  if (extraSaved > 0) {
    lines.push(`Saved timezones (non-roster): ${formatNumber(extraSaved)}`);
  }

  if (!tzCounts.size) {
    lines.push("No timezone data yet.");
    return lines.join("\n");
  }

  const entries = Array.from(tzCounts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0]);
  });

  const maxEntries = 12;
  const shown = entries.slice(0, maxEntries);
  const otherCount = entries.slice(maxEntries).reduce((acc, [, count]) => acc + count, 0);

  lines.push("", "Top timezones:");
  for (const [label, count] of shown) {
    lines.push(`${label}: ${formatNumber(count)}`);
  }
  if (otherCount > 0) {
    lines.push(`Other: ${formatNumber(otherCount)}`);
  }

  return lines.join("\n");
}

/**
 * @description Builds event participant average lines for command processing.
 * @param counts - Input counts required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildEventParticipantAverageLines(counts: StatCounts): string {
  return [
    `Avg/event (day): ${formatAverage(counts.daily)}`,
    `Avg/event (last 7d): ${formatAverage(counts.weekly)}`,
    `Avg/event (last 30d): ${formatAverage(counts.monthly)}`,
    `Avg/event (all-time): ${formatAverage(counts.alltime)}`,
  ].join("\n");
}

/**
 * @description Retrieves message counts for command processing.
 * @param doc - Input doc required to retrieve the required data.
 * @param dayKey - Input day key required to retrieve the required data.
 * @param weekKey - Input week key required to retrieve the required data.
 * @param monthKey - Input month key required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getMessageCounts(doc: any, dayKey: string, weekKey: string, monthKey: string): StatCounts {
  return {
    daily: doc && doc.messageDayKey === dayKey ? doc.messageDaily ?? 0 : 0,
    weekly: doc && doc.messageWeekKey === weekKey ? doc.messageWeekly ?? 0 : 0,
    monthly: doc && doc.messageMonthKey === monthKey ? doc.messageMonthly ?? 0 : 0,
    alltime: doc?.messageAllTime ?? 0,
  };
}

/**
 * @description Retrieves voice counts for command processing.
 * @param doc - Input doc required to retrieve the required data.
 * @param dayKey - Input day key required to retrieve the required data.
 * @param weekKey - Input week key required to retrieve the required data.
 * @param monthKey - Input month key required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getVoiceCounts(doc: any, dayKey: string, weekKey: string, monthKey: string): StatCounts {
  return {
    daily: doc && doc.voiceDayKey === dayKey ? doc.voiceSecondsDaily ?? 0 : 0,
    weekly: doc && doc.voiceWeekKey === weekKey ? doc.voiceSecondsWeekly ?? 0 : 0,
    monthly: doc && doc.voiceMonthKey === monthKey ? doc.voiceSecondsMonthly ?? 0 : 0,
    alltime: doc?.voiceSecondsAllTime ?? 0,
  };
}

/**
 * @description Retrieves event counts for command processing.
 * @param doc - Input doc required to retrieve the required data.
 * @param dayKey - Input day key required to retrieve the required data.
 * @param weekKey - Input week key required to retrieve the required data.
 * @param monthKey - Input month key required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getEventCounts(doc: any, dayKey: string, weekKey: string, monthKey: string): StatCounts {
  return {
    daily: doc && doc.eventDayKey === dayKey ? doc.eventDaily ?? 0 : 0,
    weekly: doc && doc.eventWeekKey === weekKey ? doc.eventWeekly ?? 0 : 0,
    monthly: doc && doc.eventMonthKey === monthKey ? doc.eventMonthly ?? 0 : 0,
    alltime: doc?.eventAllTime ?? 0,
  };
}

/**
 * @description Retrieves event log counts for command processing.
 * @param doc - Input doc required to retrieve the required data.
 * @param dayKey - Input day key required to retrieve the required data.
 * @param weekKey - Input week key required to retrieve the required data.
 * @param monthKey - Input month key required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getEventLogCounts(doc: any, dayKey: string, weekKey: string, monthKey: string): EventLogCounts {
  return {
    daily: doc && doc.eventLogDayKey === dayKey ? doc.eventLogDaily ?? 0 : 0,
    weekly: doc && doc.eventLogWeekKey === weekKey ? doc.eventLogWeekly ?? 0 : 0,
    monthly: doc && doc.eventLogMonthKey === monthKey ? doc.eventLogMonthly ?? 0 : 0,
    alltime: doc?.eventLogAllTime ?? 0,
  };
}

/**
 * @description Handles field for for command processing.
 * @param mode - Input mode required to run this routine.
 * @param timeframe - Input timeframe required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function sortFieldFor(mode: "messages" | "voice" | "events", timeframe: StatsTimeframe): string {
  if (mode === "messages") {
    if (timeframe === "daily") return "messageDaily";
    if (timeframe === "weekly") return "messageWeekly";
    if (timeframe === "monthly") return "messageMonthly";
    return "messageAllTime";
  }
  if (mode === "voice") {
    if (timeframe === "daily") return "voiceSecondsDaily";
    if (timeframe === "weekly") return "voiceSecondsWeekly";
    if (timeframe === "monthly") return "voiceSecondsMonthly";
    return "voiceSecondsAllTime";
  }
  if (timeframe === "daily") return "eventDaily";
  if (timeframe === "weekly") return "eventWeekly";
  if (timeframe === "monthly") return "eventMonthly";
  return "eventAllTime";
}

/**
 * @description Handles for for command processing.
 * @param guildId - Input guild id required to run this routine.
 * @param mode - Input mode required to run this routine.
 * @param timeframe - Input timeframe required to run this routine.
 * @param dayKey - Input day key required to run this routine.
 * @param weekKey - Input week key required to run this routine.
 * @param monthKey - Input month key required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function filterFor(
  guildId: string,
  mode: "messages" | "voice" | "events",
  timeframe: StatsTimeframe,
  dayKey: string,
  weekKey: string,
  monthKey: string
) {
  const filter: Record<string, any> = { guildId };
  if (mode === "messages") {
    if (timeframe === "daily") filter.messageDayKey = dayKey;
    if (timeframe === "weekly") filter.messageWeekKey = weekKey;
    if (timeframe === "monthly") filter.messageMonthKey = monthKey;
  } else if (mode === "voice") {
    if (timeframe === "daily") filter.voiceDayKey = dayKey;
    if (timeframe === "weekly") filter.voiceWeekKey = weekKey;
    if (timeframe === "monthly") filter.voiceMonthKey = monthKey;
  } else {
    if (timeframe === "daily") filter.eventDayKey = dayKey;
    if (timeframe === "weekly") filter.eventWeekKey = weekKey;
    if (timeframe === "monthly") filter.eventMonthKey = monthKey;
  }
  return filter;
}

/**
 * @description Formats top list for command processing.
 * @param users - Input users required to format outgoing content.
 * @param formatter - Input formatter required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatTopList(
  users: Array<{ userId: string; value: number }>,
  formatter: (value: number) => string
): string {
  if (!users.length) return "No data yet.";
  return users
    .map((entry, index) => `#${index + 1} <@${entry.userId}> - ${formatter(entry.value)}`)
    .join("\n");
}

/**
 * @description Handles participants for command processing.
 * @param participantCounts - Input participant counts required to run this routine.
 * @param eventCounts - Input event counts required to run this routine.
 * @param timeframe - Input timeframe required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function averageParticipants(
  participantCounts: StatCounts,
  eventCounts: EventLogCounts,
  timeframe: StatsTimeframe
): number {
  const participants =
    timeframe === "daily"
      ? participantCounts.daily
      : timeframe === "weekly"
      ? participantCounts.weekly
      : timeframe === "monthly"
      ? participantCounts.monthly
      : participantCounts.alltime;
  const events =
    timeframe === "daily"
      ? eventCounts.daily
      : timeframe === "weekly"
      ? eventCounts.weekly
      : timeframe === "monthly"
      ? eventCounts.monthly
      : eventCounts.alltime;
  if (!events) return 0;
  return participants / events;
}

/**
 * @description Retrieves top users for command processing.
 * @param guildId - Input guild id required to retrieve the required data.
 * @param mode - Input mode required to retrieve the required data.
 * @param timeframe - Input timeframe required to retrieve the required data.
 * @param dayKey - Input day key required to retrieve the required data.
 * @param weekKey - Input week key required to retrieve the required data.
 * @param monthKey - Input month key required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
async function getTopUsers(
  guildId: string,
  mode: "messages" | "voice" | "events",
  timeframe: StatsTimeframe,
  dayKey: string,
  weekKey: string,
  monthKey: string
): Promise<Array<{ userId: string; value: number }>> {
  const sortField = sortFieldFor(mode, timeframe);
  const filter = filterFor(guildId, mode, timeframe, dayKey, weekKey, monthKey);
  filter[sortField] = { $gt: 0 };

  const docs = await UserStatsModel.find(filter, { userId: 1, [sortField]: 1 })
    .sort({ [sortField]: -1 })
    .limit(5)
    .lean();

  return docs.map((doc) => ({
    userId: doc.userId,
    value: (doc as unknown as Record<string, number>)[sortField] ?? 0,
  }));
}

/**
 * @description Formats average for command processing.
 * @param value - Input value required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatAverage(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return value.toFixed(2);
}

/**
 * @description Handles in month for command processing.
 * @param date - Input date required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function daysInMonth(date = new Date()): number {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

/**
 * @description Handles since for command processing.
 * @param date - Input date required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function daysSince(date?: Date | null): number {
  if (!date) return 1;
  const diffMs = Date.now() - new Date(date).getTime();
  return Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
}

/**
 * @description Handles since for command processing.
 * @param date - Input date required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function weeksSince(date?: Date | null): number {
  if (!date) return 0;
  const diffMs = Date.now() - new Date(date).getTime();
  const weeks = diffMs / (7 * 24 * 60 * 60 * 1000);
  return Math.max(1, weeks);
}

/**
 * @description Handles since for command processing.
 * @param date - Input date required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function monthsSince(date?: Date | null): number {
  if (!date) return 0;
  const start = new Date(date);
  const now = new Date();
  const months =
    (now.getUTCFullYear() - start.getUTCFullYear()) * 12 +
    (now.getUTCMonth() - start.getUTCMonth()) +
    1;
  return Math.max(1, months);
}

const SPARK_CHARS = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];
let chartRegistered = false;

/**
 * @description Ensures chart registered for command processing.
 * @returns Completes after applying side effects for this routine.
 */
function ensureChartRegistered(): void {
  if (chartRegistered) return;
  Chart.register(...registerables);
  chartRegistered = true;
}

/**
 * @description Builds sparkline for command processing.
 * @param values - Input values required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildSparkline(values: number[]): string {
  const max = Math.max(...values);
  if (!Number.isFinite(max) || max <= 0) return "—";
  return values
    .map((value) => {
      const ratio = value / max;
      const idx = Math.min(
        SPARK_CHARS.length - 1,
        Math.max(0, Math.round(ratio * (SPARK_CHARS.length - 1)))
      );
      return SPARK_CHARS[idx];
    })
    .join("");
}

/**
 * @description Handles values for command processing.
 * @param values - Input values required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function sumValues(values: number[]): number {
  return values.reduce((acc, value) => acc + value, 0);
}

/**
 * @description Builds date keys for command processing.
 * @param days - Input days required to build the required output.
 * @param end - Input end required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildDateKeys(days: number, end = new Date()): string[] {
  const endDate = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(endDate);
    d.setUTCDate(d.getUTCDate() - i);
    keys.push(StatisticsService.getDayKey(d));
  }
  return keys;
}

/**
 * @description Sums field over keys for command processing.
 * @param map - Input map required to run this routine.
 * @param keys - Input keys required to run this routine.
 * @param field - Input field required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function sumFieldOverKeys(
  map: Map<string, Record<string, number>>,
  keys: string[],
  field: string
): number {
  return keys.reduce((acc, key) => acc + Number(map.get(key)?.[field] ?? 0), 0);
}

/**
 * @description Builds rolling window totals for command processing.
 * @param map - Input map required to build the required output.
 * @param field - Input field required to build the required output.
 * @param now - Input now required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildRollingWindowTotals(
  map: Map<string, Record<string, number>>,
  field: string,
  now = new Date()
): Pick<StatCounts, "daily" | "weekly" | "monthly"> {
  const dayKeys = buildDateKeys(1, now);
  const weekKeys = buildDateKeys(7, now);
  const monthKeys = buildDateKeys(30, now);

  return {
    daily: sumFieldOverKeys(map, dayKeys, field),
    weekly: sumFieldOverKeys(map, weekKeys, field),
    monthly: sumFieldOverKeys(map, monthKeys, field),
  };
}

/**
 * @description Builds previous range end for command processing.
 * @param days - Input days required to build the required output.
 * @param end - Input end required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildPreviousRangeEnd(days: number, end = new Date()): Date {
  const date = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
  date.setUTCDate(date.getUTCDate() - days);
  return date;
}

type Series = {
  keys: string[];
  values: number[];
  prevValues: number[];
  total: number;
  prevTotal: number;
  max: number;
  maxKey?: string;
  activeDays: number;
};

/**
 * @description Builds series for command processing.
 * @param keys - Input keys required to build the required output.
 * @param prevKeys - Input prev keys required to build the required output.
 * @param map - Input map required to build the required output.
 * @param field - Input field required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildSeries(
  keys: string[],
  prevKeys: string[],
  map: Map<string, Record<string, number>>,
  field: string
): Series {
  const values = keys.map((key) => map.get(key)?.[field] ?? 0);
  const prevValues = prevKeys.map((key) => map.get(key)?.[field] ?? 0);
  const total = sumValues(values);
  const prevTotal = sumValues(prevValues);
  const max = Math.max(...values);
  const maxIndex = values.indexOf(max);
  const maxKey = maxIndex >= 0 && max > 0 ? keys[maxIndex] : undefined;
  const activeDays = values.filter((v) => v > 0).length;
  return { keys, values, prevValues, total, prevTotal, max, maxKey, activeDays };
}

/**
 * @description Formats delta for command processing.
 * @param current - Input current required to format outgoing content.
 * @param previous - Input previous required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatDelta(current: number, previous: number): string {
  if (!Number.isFinite(previous) || previous <= 0) return "N/A";
  const diff = current - previous;
  const pct = (diff / previous) * 100;
  const sign = pct >= 0 ? "+" : "";
  return `${sign}${pct.toFixed(1)}%`;
}

/**
 * @description Formats peak for command processing.
 * @param series - Input series required to format outgoing content.
 * @param formatter - Input formatter required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatPeak(series: Series, formatter: (value: number) => string): string {
  if (!series.maxKey || !Number.isFinite(series.max) || series.max <= 0) return "Peak: N/A";
  return `Peak: ${formatter(series.max)} on ${series.maxKey}`;
}

/**
 * @description Handles streak for command processing.
 * @param values - Input values required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function calcStreak(values: number[]): { current: number; longest: number } {
  let current = 0;
  for (let i = values.length - 1; i >= 0; i -= 1) {
    if (values[i] > 0) current += 1;
    else break;
  }
  let longest = 0;
  let running = 0;
  for (const value of values) {
    if (value > 0) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }
  return { current, longest };
}

/**
 * @description Builds trend field for command processing.
 * @param label - Input label required to build the required output.
 * @param series - Input series required to build the required output.
 * @param formatter - Input formatter required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildTrendField(
  label: string,
  series: Series,
  formatter: (value: number) => string
): { name: string; value: string } {
  const avg = series.values.length ? series.total / series.values.length : 0;
  const streaks = calcStreak(series.values);
  return {
    name: `${label} Trend`,
    value: [
      buildSparkline(series.values),
      `Total: ${formatter(series.total)} (${formatDelta(series.total, series.prevTotal)})`,
      `Avg/day: ${formatter(avg)}`,
      formatPeak(series, formatter),
      `Active days: ${series.activeDays}/${series.values.length}`,
      `Streak: ${streaks.current} (best ${streaks.longest})`,
    ].join("\n"),
  };
}

/**
 * @description Loads daily map for command processing.
 * @param model - Input model required to load required data.
 * @param filter - Input filter required to load required data.
 * @param startKey - Input start key required to load required data.
 * @param endKey - Input end key required to load required data.
 * @returns Resolves when the routine has finished.
 */
async function loadDailyMap(
  model: any,
  filter: Record<string, unknown>,
  startKey: string,
  endKey: string
): Promise<Map<string, Record<string, number>>> {
  const docs = await model
    .find({ ...filter, dateKey: { $gte: startKey, $lte: endKey } })
    .lean();
  const map = new Map<string, Record<string, number>>();
  for (const doc of docs) {
    map.set(doc.dateKey, doc as Record<string, number>);
  }
  return map;
}

/**
 * @description Builds short labels for command processing.
 * @param keys - Input keys required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildShortLabels(keys: string[]): string[] {
  return keys.map((key) => key.slice(5));
}

/**
 * @description Formats voice tick for command processing.
 * @param value - Input value required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatVoiceTick(value: number): string {
  if (value >= 3600) return `${Math.round(value / 3600)}h`;
  if (value >= 60) return `${Math.round(value / 60)}m`;
  return `${Math.round(value)}s`;
}

/**
 * @description Builds line chart buffer for command processing.
 * @param title - Input title required to build the required output.
 * @param labels - Input labels required to build the required output.
 * @param values - Input values required to build the required output.
 * @param color - Input color required to build the required output.
 * @param tickFormatter - Input tick formatter required to build the required output.
 * @returns Resolves when the routine has finished.
 */
async function buildLineChartBuffer(
  title: string,
  labels: string[],
  values: number[],
  color: string,
  tickFormatter: (value: number) => string
): Promise<Buffer> {
  ensureChartRegistered();
  const width = 900;
  const height = 220;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const chart = new Chart(ctx as any, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: title,
          data: values,
          borderColor: color,
          backgroundColor: "rgba(0,0,0,0)",
          borderWidth: 2,
          tension: 0.3,
          pointRadius: 0,
        },
      ],
    },
    options: {
      responsive: false,
      plugins: {
        legend: { display: false },
        title: {
          display: true,
          text: title,
          color: "#e5e7eb",
          font: { size: 14, weight: "bold" },
        },
      },
      scales: {
        x: {
          ticks: { color: "#9ca3af", maxTicksLimit: 8 },
          grid: { color: "rgba(255,255,255,0.06)" },
        },
        y: {
          ticks: {
            color: "#9ca3af",
            callback: (value) => tickFormatter(Number(value)),
          },
          grid: { color: "rgba(255,255,255,0.06)" },
        },
      },
      layout: { padding: { left: 12, right: 12, top: 8, bottom: 8 } },
    },
  });

  const buffer = await canvas.encode("png");
  chart.destroy();
  return buffer;
}

/**
 * @description Handles chart buffers for command processing.
 * @param buffers - Input buffers required to run this routine.
 * @returns Resolves when the routine has finished.
 */
async function stackChartBuffers(buffers: Buffer[]): Promise<Buffer> {
  const width = 900;
  const chartHeight = 220;
  const gap = 12;
  const height = buffers.length * chartHeight + (buffers.length - 1) * gap;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0f1115";
  ctx.fillRect(0, 0, width, height);

  for (let i = 0; i < buffers.length; i += 1) {
    const img = await loadImage(buffers[i]);
    const y = i * (chartHeight + gap);
    ctx.drawImage(img, 0, y, width, chartHeight);
  }

  return canvas.encode("png");
}

export default class StatisticsCommand extends Command {
    /**
 * @description Initializes StatisticsCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "statistics",
      description: "View message and voice statistics.",
      category: Category.Utilities,
      default_member_permissions: 0 as unknown as bigint,
      dm_permission: false,
      cooldown: 3,
      options: [
        {
          name: "user",
          description: "User to view stats for",
          type: ApplicationCommandOptionType.User,
          required: false,
        },
        {
          name: "mode",
          description: "Which stats to show",
          type: ApplicationCommandOptionType.String,
          required: false,
          choices: [
            { name: "Messages", value: "messages" },
            { name: "Voice", value: "voice" },
            { name: "Events", value: "events" },
            { name: "Average", value: "average" },
            { name: "All", value: "all" },
          ],
        },
        {
          name: "range",
          description: "Days to graph (trend view)",
          type: ApplicationCommandOptionType.String,
          required: false,
          choices: [
            { name: "7 days", value: "7" },
            { name: "30 days", value: "30" },
            { name: "90 days", value: "90" },
          ],
        },
      ],
    });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
public async Execute(interaction: ChatInputCommandInteraction<CacheType>) {
    if (!interaction.guildId) {
      return interaction.reply({
        content: "This command can only be used in a server.",
        ephemeral: true,
      });
    }

    const guildId = interaction.guildId;
    const targetUser = interaction.options.getUser("user") as User | null;
    const timeframe: StatsTimeframe = "alltime";
    const mode = (interaction.options.getString("mode") ?? "all") as StatsMode;
    const rangeRaw = interaction.options.getString("range") ?? "30";
    const rangeDays = Math.min(90, Math.max(7, Number(rangeRaw) || 30));

    const dayKey = StatisticsService.getDayKey();
    const weekKey = StatisticsService.getWeekKey();
    const monthKey = StatisticsService.getMonthKey();

    await interaction.deferReply({ ephemeral: true });

    if (targetUser) {
      const doc = await UserStatsModel.findOne({ guildId, userId: targetUser.id }).lean();
      const messageCounts = getMessageCounts(doc, dayKey, weekKey, monthKey);
      const voiceCounts = getVoiceCounts(doc, dayKey, weekKey, monthKey);
      const eventCounts = getEventCounts(doc, dayKey, weekKey, monthKey);
      const now = new Date();
      const currentKeys = buildDateKeys(rangeDays, now);
      const prevKeys = buildDateKeys(rangeDays, buildPreviousRangeEnd(rangeDays, now));
      const startKey = prevKeys[0] ?? currentKeys[0];
      const rollingStartKey = buildDateKeys(30, now)[0] ?? startKey;
      const loadStartKey = startKey < rollingStartKey ? startKey : rollingStartKey;
      const endKey = currentKeys[currentKeys.length - 1];

      const [userMap] = await Promise.all([
        loadDailyMap(UserDailyStatsModel, { guildId, userId: targetUser.id }, loadStartKey, endKey),
      ]);

      const messageSeries = buildSeries(currentKeys, prevKeys, userMap, "messageCount");
      const voiceSeries = buildSeries(currentKeys, prevKeys, userMap, "voiceSeconds");
      const eventSeries = buildSeries(currentKeys, prevKeys, userMap, "eventCount");
      const participantSeries = buildSeries(currentKeys, prevKeys, userMap, "eventParticipants");

      const embed = new EmbedBuilder()
        .setTitle(`Statistics for ${targetUser.tag}`)
        .setDescription(
          mode === "average"
            ? "Averages (UTC, rolling last 7/30 days)"
            : `Totals (daily / weekly / monthly / all-time) • Trend: last ${rangeDays} days (UTC)`
        )
        .setColor("Blue");

      if (mode === "messages" || mode === "all") {
        embed.addFields({
          name: "Messages",
          value: buildCountLines(messageCounts, formatNumber),
          inline: false,
        });
      }

      if (mode === "voice" || mode === "all") {
        embed.addFields({
          name: "Voice",
          value: buildCountLines(voiceCounts, formatDuration),
          inline: false,
        });
      }

      if (mode === "events" || mode === "all") {
        const avgWeek = weeksSince(doc?.eventFirstAt)
          ? eventCounts.alltime / weeksSince(doc?.eventFirstAt)
          : 0;
        const avgMonth = monthsSince(doc?.eventFirstAt)
          ? eventCounts.alltime / monthsSince(doc?.eventFirstAt)
          : 0;
        embed.addFields(
          {
            name: "Events",
            value: [
              buildCountLines(eventCounts, formatNumber),
              `Avg/week: ${formatAverage(avgWeek)}`,
              `Avg/month: ${formatAverage(avgMonth)}`,
            ].join("\n"),
            inline: false,
          },
          {
            name: "Event Participants",
            value: [
              buildCountLines(eventCounts, formatNumber),
            ].join("\n\n"),
            inline: false,
          }
        );
      }

      if (mode === "average") {
        const createdAt = (doc as any)?.createdAt as Date | undefined;
        const daysTotal = daysSince(createdAt);
        const messageRolling = buildRollingWindowTotals(userMap, "messageCount", now);
        const voiceRolling = buildRollingWindowTotals(userMap, "voiceSeconds", now);
        const eventRolling = buildRollingWindowTotals(userMap, "eventCount", now);
        const participantRolling = buildRollingWindowTotals(userMap, "eventParticipants", now);
        const avgMessages = {
          daily: messageRolling.daily,
          weekly: messageRolling.weekly / 7,
          monthly: messageRolling.monthly / 30,
          alltime: messageCounts.alltime / daysTotal,
        };
        const avgVoice = {
          daily: voiceRolling.daily,
          weekly: voiceRolling.weekly / 7,
          monthly: voiceRolling.monthly / 30,
          alltime: voiceCounts.alltime / daysTotal,
        };
        const avgEvents = {
          daily: eventRolling.daily,
          weekly: eventRolling.weekly / 7,
          monthly: eventRolling.monthly / 30,
          alltime: eventCounts.alltime / daysTotal,
        };
        const avgParticipants = {
          daily: participantRolling.daily,
          weekly: participantRolling.weekly / 7,
          monthly: participantRolling.monthly / 30,
          alltime: eventCounts.alltime / daysTotal,
        };

        embed.addFields(
          {
            name: "Messages",
            value: buildAverageLines(avgMessages, formatAverage),
            inline: true,
          },
          {
            name: "Voice",
            value: buildAverageLines(avgVoice, formatAverageDuration),
            inline: true,
          },
          {
            name: "Events",
            value: buildAverageLines(avgEvents, formatAverage),
            inline: true,
          },
          {
            name: "Event Participants",
            value: buildAverageLines(avgParticipants, formatAverage),
            inline: true,
          }
        );
      }

      try {
        const labels = buildShortLabels(currentKeys);
        const bufferPromises: Array<Promise<Buffer>> = [];

        if (mode === "messages") {
          bufferPromises.push(
            buildLineChartBuffer("Messages", labels, messageSeries.values, "#60a5fa", formatNumber)
          );
        } else if (mode === "voice") {
          bufferPromises.push(
            buildLineChartBuffer("Voice", labels, voiceSeries.values, "#34d399", formatVoiceTick)
          );
        } else if (mode === "events") {
          bufferPromises.push(
            buildLineChartBuffer("Events", labels, eventSeries.values, "#f59e0b", formatNumber)
          );
          bufferPromises.push(
            buildLineChartBuffer(
              "Event Participants",
              labels,
              participantSeries.values,
              "#f472b6",
              formatNumber
            )
          );
        } else {
          bufferPromises.push(
            buildLineChartBuffer("Messages", labels, messageSeries.values, "#60a5fa", formatNumber),
            buildLineChartBuffer("Voice", labels, voiceSeries.values, "#34d399", formatVoiceTick),
            buildLineChartBuffer("Events", labels, eventSeries.values, "#f59e0b", formatNumber),
            buildLineChartBuffer(
              "Event Participants",
              labels,
              participantSeries.values,
              "#f472b6",
              formatNumber
            )
          );
        }

        const buffers = await Promise.all(bufferPromises);
        const stacked = await stackChartBuffers(buffers);
        const attachment = new AttachmentBuilder(stacked, { name: "stats_trends.png" });
        embed.setImage("attachment://stats_trends.png");
        return interaction.editReply({ embeds: [embed], files: [attachment] });
      } catch (err) {
        logger.warn("[Statistics] Failed to build charts", err);
        return interaction.editReply({ embeds: [embed] });
      }
    }

    const guildDoc = await GuildStatsModel.findOne({ guildId }).lean();
    const messageCounts = getMessageCounts(guildDoc, dayKey, weekKey, monthKey);
    const voiceCounts = getVoiceCounts(guildDoc, dayKey, weekKey, monthKey);
    const eventCounts = getEventCounts(guildDoc, dayKey, weekKey, monthKey);
    const eventLogCounts = getEventLogCounts(guildDoc, dayKey, weekKey, monthKey);
    const now = new Date();
    const currentKeys = buildDateKeys(rangeDays, now);
    const prevKeys = buildDateKeys(rangeDays, buildPreviousRangeEnd(rangeDays, now));
    const startKey = prevKeys[0] ?? currentKeys[0];
    const rollingStartKey = buildDateKeys(30, now)[0] ?? startKey;
    const loadStartKey = startKey < rollingStartKey ? startKey : rollingStartKey;
    const endKey = currentKeys[currentKeys.length - 1];
    const guildMap = await loadDailyMap(GuildDailyStatsModel, { guildId }, loadStartKey, endKey);

    const includeDatabase = mode === "all";
    let rosterActivityLines = "";
    let timezoneLines = "";
    if (includeDatabase) {
      const nowMs = Date.now();
      const weekAgo = new Date(nowMs - 7 * 24 * 60 * 60 * 1000);
      const monthAgo = new Date(nowMs - 30 * 24 * 60 * 60 * 1000);

      const [rosterTotal, rosterInactiveWeek, rosterInactiveMonth, rosterMissingLastSeen, rosterTimezones] =
        await Promise.all([
          RosterEntryModel.countDocuments({}),
          RosterEntryModel.countDocuments({
            $or: [
              { lastSeen: { $lt: weekAgo } },
              { lastSeen: { $exists: false } },
              { lastSeen: null },
            ],
          }),
          RosterEntryModel.countDocuments({
            $or: [
              { lastSeen: { $lt: monthAgo } },
              { lastSeen: { $exists: false } },
              { lastSeen: null },
            ],
          }),
          RosterEntryModel.countDocuments({
            $or: [{ lastSeen: { $exists: false } }, { lastSeen: null }],
          }),
          RosterEntryModel.find(
            { timezone: { $exists: true, $ne: "" } },
            { discordId: 1, timezone: 1 }
          ).lean(),
        ]);

      const rosterIds = new Set<string>();
      const tzCounts = new Map<string, number>();
      for (const entry of rosterTimezones) {
        rosterIds.add(entry.discordId);
        const label = normalizeTimezoneLabel(entry.timezone ?? "");
        if (!label) continue;
        tzCounts.set(label, (tzCounts.get(label) ?? 0) + 1);
      }

      const userTimezones = await UserTimezoneModel.find(
        rosterIds.size ? { discordId: { $nin: Array.from(rosterIds) } } : {},
        { discordId: 1, timezone: 1 }
      ).lean();

      for (const entry of userTimezones) {
        const label = normalizeTimezoneLabel(entry.timezone ?? "");
        if (!label) continue;
        tzCounts.set(label, (tzCounts.get(label) ?? 0) + 1);
      }

      rosterActivityLines = buildRosterActivityLines(
        rosterTotal,
        rosterInactiveWeek,
        rosterInactiveMonth,
        rosterMissingLastSeen
      );
      timezoneLines = buildTimezoneLines(
        rosterTotal,
        rosterTimezones.length,
        userTimezones.length,
        tzCounts
      );
    }

    const messageSeries = buildSeries(currentKeys, prevKeys, guildMap, "messageCount");
    const voiceSeries = buildSeries(currentKeys, prevKeys, guildMap, "voiceSeconds");
    const eventSeries = buildSeries(currentKeys, prevKeys, guildMap, "eventCount");
    const participantSeries = buildSeries(currentKeys, prevKeys, guildMap, "eventParticipants");

    const embed = new EmbedBuilder()
      .setTitle("Server Statistics")
      .setDescription(
        mode === "average"
          ? "Averages (UTC, rolling last 7/30 days)"
          : `Totals (daily / weekly / monthly / all-time) • Trend: last ${rangeDays} days (UTC)`
      )
      .setColor("Blue");

    if (mode === "messages") {
      embed.addFields({
        name: "Messages",
        value: buildCountLines(messageCounts, formatNumber),
        inline: false,
      });
    } else if (mode === "voice") {
      embed.addFields({
        name: "Voice",
        value: buildCountLines(voiceCounts, formatDuration),
        inline: false,
      });
    } else if (mode === "all") {
      embed.addFields({
        name: "Messages",
        value: buildCountLines(messageCounts, formatNumber),
        inline: false,
      });
      embed.addFields({
        name: "Voice",
        value: buildCountLines(voiceCounts, formatDuration),
        inline: false,
      });
    }

    if (mode === "events" || mode === "all") {
      const avgParticipants = averageParticipants(eventCounts, eventLogCounts, timeframe);
      embed.addFields(
        {
          name: "Events",
          value: buildCountLines(eventLogCounts, formatNumber),
          inline: false,
        },
        {
          name: "Event Participants",
          value: [
            buildCountLines(eventCounts, formatNumber),
            `Avg/event (${timeframe}): ${formatAverage(avgParticipants)}`,
          ].join("\n"),
          inline: false,
        }
      );
    }

    if (mode === "average") {
      const createdAt = (guildDoc as any)?.createdAt as Date | undefined;
      const daysTotal = daysSince(createdAt);
      const messageRolling = buildRollingWindowTotals(guildMap, "messageCount", now);
      const voiceRolling = buildRollingWindowTotals(guildMap, "voiceSeconds", now);
      const eventLogRolling = buildRollingWindowTotals(guildMap, "eventCount", now);
      const participantRolling = buildRollingWindowTotals(guildMap, "eventParticipants", now);
      const avgMessages = {
        daily: messageRolling.daily,
        weekly: messageRolling.weekly / 7,
        monthly: messageRolling.monthly / 30,
        alltime: messageCounts.alltime / daysTotal,
      };
      const avgVoice = {
        daily: voiceRolling.daily,
        weekly: voiceRolling.weekly / 7,
        monthly: voiceRolling.monthly / 30,
        alltime: voiceCounts.alltime / daysTotal,
      };
      const avgEvents = {
        daily: eventLogRolling.daily,
        weekly: eventLogRolling.weekly / 7,
        monthly: eventLogRolling.monthly / 30,
        alltime: eventLogCounts.alltime / daysTotal,
      };
      const rollingEventCounts: EventLogCounts = {
        daily: eventLogRolling.daily,
        weekly: eventLogRolling.weekly,
        monthly: eventLogRolling.monthly,
        alltime: eventLogCounts.alltime,
      };
      const rollingParticipantCounts: StatCounts = {
        daily: participantRolling.daily,
        weekly: participantRolling.weekly,
        monthly: participantRolling.monthly,
        alltime: eventCounts.alltime,
      };
      const avgParticipants = {
        daily: averageParticipants(rollingParticipantCounts, rollingEventCounts, "daily"),
        weekly: averageParticipants(rollingParticipantCounts, rollingEventCounts, "weekly"),
        monthly: averageParticipants(rollingParticipantCounts, rollingEventCounts, "monthly"),
        alltime: averageParticipants(rollingParticipantCounts, rollingEventCounts, "alltime"),
      };

      embed.addFields(
        {
          name: "Messages",
          value: buildAverageLines(avgMessages, formatAverage),
          inline: true,
        },
        {
          name: "Voice",
          value: buildAverageLines(avgVoice, formatAverageDuration),
          inline: true,
        },
        {
          name: "Events",
          value: buildAverageLines(avgEvents, formatAverage),
          inline: true,
        },
        {
          name: "Event Participants",
          value: buildEventParticipantAverageLines(avgParticipants),
          inline: true,
        }
      );
    }

    if (includeDatabase) {
      embed.addFields(
        {
          name: "Roster Activity",
          value: rosterActivityLines,
          inline: false,
        },
        {
          name: "Timezones",
          value: timezoneLines,
          inline: false,
        }
      );
    }

    try {
      const labels = buildShortLabels(currentKeys);
      const bufferPromises: Array<Promise<Buffer>> = [];

      if (mode === "messages") {
        bufferPromises.push(
          buildLineChartBuffer("Messages", labels, messageSeries.values, "#60a5fa", formatNumber)
        );
      } else if (mode === "voice") {
        bufferPromises.push(
          buildLineChartBuffer("Voice", labels, voiceSeries.values, "#34d399", formatVoiceTick)
        );
      } else if (mode === "events") {
        bufferPromises.push(
          buildLineChartBuffer("Events", labels, eventSeries.values, "#f59e0b", formatNumber)
        );
        bufferPromises.push(
          buildLineChartBuffer(
            "Event Participants",
            labels,
            participantSeries.values,
            "#f472b6",
            formatNumber
          )
        );
      } else {
        bufferPromises.push(
          buildLineChartBuffer("Messages", labels, messageSeries.values, "#60a5fa", formatNumber),
          buildLineChartBuffer("Voice", labels, voiceSeries.values, "#34d399", formatVoiceTick),
          buildLineChartBuffer("Events", labels, eventSeries.values, "#f59e0b", formatNumber),
          buildLineChartBuffer(
            "Event Participants",
            labels,
            participantSeries.values,
            "#f472b6",
            formatNumber
          )
        );
      }

      const buffers = await Promise.all(bufferPromises);
      const stacked = await stackChartBuffers(buffers);
      const attachment = new AttachmentBuilder(stacked, { name: "stats_trends.png" });
      embed.setImage("attachment://stats_trends.png");
      return interaction.editReply({ embeds: [embed], files: [attachment] });
    } catch (err) {
      logger.warn("[Statistics] Failed to build charts", err);
      return interaction.editReply({ embeds: [embed] });
    }
  }
}
