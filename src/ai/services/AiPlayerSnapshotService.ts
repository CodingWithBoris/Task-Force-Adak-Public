/**
 * @file src/ai/services/AiPlayerSnapshotService.ts
 * @description Implements ai player snapshot service AI service logic, coordinating retrieval, generation, scoring, and guardrails used by TF-A assistant features.
 */
import CaseRecordModel from "../../base/schemas/CaseRecord";
import DepartmentMemberModel from "../../base/schemas/DepartmentMember";
import EidProfileModel from "../../base/schemas/EidProfile";
import EventQuotaModel from "../../base/schemas/EventQuota";
import GuildBackupModel from "../../base/schemas/GuildBackup";
import GuildDailyStatsModel from "../../base/schemas/GuildDailyStats";
import UserDailyStatsModel from "../../base/schemas/UserDailyStats";
import UserModerationModel from "../../base/schemas/UserModeration";
import UserStatsModel from "../../base/schemas/UserStats";
import UserTimezoneModel from "../../base/schemas/UserTimezone";
import ConversationHistoryModel from "../models/conversationHistory.model";

type WeekStartsOn = "monday" | "sunday";

type PlayerScore = {
  userId: string;
  score: number;
  messageAllTime: number;
  voiceSecondsAllTime: number;
  eventAllTime: number;
};

type PlayerDailyAggregate = {
  _id: string;
  messageCount: number;
  voiceSeconds: number;
  eventParticipants: number;
  eventCount: number;
};

type PlayerConversationAggregate = {
  _id: string;
  userMessages: number;
  assistantMessages: number;
  lastConversationAt?: Date;
};

type PlayerCaseSummary = {
  infractionTotal: number;
  infractionEntries: number;
  latestInfractionAt?: Date;
};

type PlayerModerationSummary = {
  warningTotal: number;
  punishmentTotal: number;
  notesLength: number;
};

type PlayerDepartmentSummary = {
  department: string;
  subDepartment?: string;
  rank: string;
};

type PlayerEidSummary = {
  fullName?: string;
  profileKinds: string[];
  lastKind?: string;
  lastExpiresAt?: Date;
};

type PlayerQuotaSummary = {
  hosted: number;
  coHosted: number;
};

type BackupMemberSummary = {
  username?: string;
  tag?: string;
  nickname?: string | null;
  joinedAt?: string | null;
  rolesCount: number;
  isBot: boolean;
};

export interface PlayerSnapshotBuildResult {
  title: string;
  content: string;
  source: string;
  tags: string[];
  playerCount: number;
}

const SNAPSHOT_TAGS = [
  "player_snapshot",
  "caserecord",
  "conversationhistory",
  "departmentmember",
  "eidprofile",
  "eventquota_weekly",
  "guildbackup",
  "guilddailystats",
  "usermoderation",
  "userdailystats",
  "userstats",
  "usertimezone",
];

/**
 * @description Retrieves iso day for service orchestration.
 * @param date - Input date required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function toIsoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * @description Retrieves week range utc for service orchestration.
 * @param now - Input now required to retrieve the required data.
 * @param weekStartsOn - Input week starts on required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getWeekRangeUtc(
  now: Date,
  weekStartsOn: WeekStartsOn,
): { start: Date; end: Date; endInclusive: Date } {
  const utcDay = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = utcDay.getUTCDay();
  const offset = weekStartsOn === "sunday" ? day : day === 0 ? 6 : day - 1;

  const start = new Date(utcDay);
  start.setUTCDate(start.getUTCDate() - offset);
  start.setUTCHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 7);
  end.setUTCHours(0, 0, 0, 0);

  const endInclusive = new Date(end);
  endInclusive.setUTCDate(endInclusive.getUTCDate() - 1);
  endInclusive.setUTCHours(23, 59, 59, 999);

  return { start, end, endInclusive };
}

/**
 * @description Formats date for service orchestration.
 * @param value - Input value required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatDate(value?: Date | string | null): string {
  if (!value) return "n/a";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "n/a";
  return date.toISOString();
}

/**
 * @description Handles seconds for service orchestration.
 * @param seconds - Input seconds required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function formatSeconds(seconds: number): string {
  const value = Math.max(0, Math.floor(seconds || 0));
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor((value % 3600) / 60);
  const secs = value % 60;
  if (hours > 0) return `${hours}h ${minutes}m ${secs}s`;
  if (minutes > 0) return `${minutes}m ${secs}s`;
  return `${secs}s`;
}

/**
 * @description Handles warning total for service orchestration.
 * @param warnings - Input warnings required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function getWarningTotal(warnings: unknown): number {
  if (!warnings) return 0;
  if (warnings instanceof Map) {
    return Array.from(warnings.values()).reduce((sum, warning: any) => {
      return sum + Number(warning?.count ?? 0);
    }, 0);
  }

  const entries = Object.values(warnings as Record<string, any>);
  return entries.reduce((sum, warning) => sum + Number(warning?.count ?? 0), 0);
}

/**
 * @description Handles normalize score for service orchestration.
 * @param value - Input value required to run this routine.
 * @param max - Input max required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeScore(value: number, max: number): number {
  if (!Number.isFinite(max) || max <= 0) return 0;
  return Math.max(0, value) / max;
}

/**
 * @description Handles compact list for service orchestration.
 * @param values - Input values required to run this routine.
 * @param max - Input max required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function compactList(values: string[], max = 6): string {
  if (!values.length) return "none";
  if (values.length <= max) return values.join(", ");
  const shown = values.slice(0, max).join(", ");
  return `${shown}, +${values.length - max} more`;
}

export default class AiPlayerSnapshotService {
    /**
 * @description Builds snapshot for service orchestration.
 * @param guildId - Input guild id required to build the required output.
 * @param weekStartsOn - Input week starts on required to build the required output.
 * @returns Resolves when the routine has finished.
 */
static async buildSnapshot(
    guildId: string,
    weekStartsOn: WeekStartsOn = "monday",
  ): Promise<PlayerSnapshotBuildResult> {
    const now = new Date();
    const week = getWeekRangeUtc(now, weekStartsOn);
    const weekStartKey = toIsoDay(week.start);
    const weekEndKey = toIsoDay(week.endInclusive);

    const [
      userStatsDocs,
      userDailyAgg,
      userTimezoneDocs,
      departmentDocs,
      caseDocs,
      moderationDocs,
      conversationAgg,
      eventQuotaDocs,
      guildDailyAgg,
      latestBackup,
      eidProfiles,
    ] = await Promise.all([
      UserStatsModel.find(
        { guildId },
        {
          userId: 1,
          messageAllTime: 1,
          voiceSecondsAllTime: 1,
          eventAllTime: 1,
        },
      ).lean(),
      UserDailyStatsModel.aggregate<PlayerDailyAggregate>([
        { $match: { guildId, dateKey: { $gte: weekStartKey, $lte: weekEndKey } } },
        {
          $group: {
            _id: "$userId",
            messageCount: { $sum: "$messageCount" },
            voiceSeconds: { $sum: "$voiceSeconds" },
            eventParticipants: { $sum: "$eventParticipants" },
            eventCount: { $sum: "$eventCount" },
          },
        },
      ]),
      UserTimezoneModel.find(
        {},
        { discordId: 1, timezone: 1, timezoneOffsetMinutes: 1 },
      ).lean(),
      DepartmentMemberModel.find(
        {},
        { discordId: 1, department: 1, subDepartment: 1, rank: 1 },
      ).lean(),
      CaseRecordModel.find(
        {},
        { userId: 1, infractions: 1 },
      ).lean(),
      UserModerationModel.find(
        { guildId },
        { userId: 1, warnings: 1, punishments: 1, notes: 1 },
      ).lean(),
      ConversationHistoryModel.aggregate<PlayerConversationAggregate>([
        { $match: { guildId } },
        {
          $group: {
            _id: "$userId",
            userMessages: { $sum: { $cond: [{ $eq: ["$role", "user"] }, 1, 0] } },
            assistantMessages: { $sum: { $cond: [{ $eq: ["$role", "assistant"] }, 1, 0] } },
            lastConversationAt: { $max: "$createdAt" },
          },
        },
      ]),
      EventQuotaModel.find(
        { guildId, eventTimestamp: { $gte: week.start, $lt: week.end } },
        { hostUserId: 1, coHostUserId: 1, eventTimestamp: 1 },
      ).lean(),
      GuildDailyStatsModel.aggregate<{ _id: null; messageCount: number; voiceSeconds: number; eventParticipants: number; eventCount: number }>([
        { $match: { guildId, dateKey: { $gte: weekStartKey, $lte: weekEndKey } } },
        {
          $group: {
            _id: null,
            messageCount: { $sum: "$messageCount" },
            voiceSeconds: { $sum: "$voiceSeconds" },
            eventParticipants: { $sum: "$eventParticipants" },
            eventCount: { $sum: "$eventCount" },
          },
        },
      ]),
      GuildBackupModel.findOne(
        { guildId },
        { takenAt: 1, counts: 1, "data.members": 1 },
      )
        .sort({ takenAt: -1 })
        .lean(),
      EidProfileModel.find(
        {},
        { userId: 1, firstName: 1, lastName: 1, lastEid: 1, profiles: 1 },
      ).lean(),
    ]);

    const backupMembersById = new Map<string, BackupMemberSummary>();
    const backupMembers = ((latestBackup as any)?.data?.members ?? []) as any[];
    for (const member of backupMembers) {
      backupMembersById.set(member.id, {
        username: member.username,
        tag: member.tag,
        nickname: member.nickname,
        joinedAt: member.joinedAt,
        rolesCount: Array.isArray(member.roles) ? member.roles.length : 0,
        isBot: Boolean(member.isBot),
      });
    }

    const basePlayerIds = new Set<string>();
    for (const [userId, summary] of backupMembersById.entries()) {
      if (!summary.isBot) basePlayerIds.add(userId);
    }
    for (const entry of userStatsDocs) {
      if (!backupMembersById.get(entry.userId)?.isBot) basePlayerIds.add(entry.userId);
    }
    for (const entry of userDailyAgg) {
      if (!backupMembersById.get(entry._id)?.isBot) basePlayerIds.add(entry._id);
    }
    for (const entry of moderationDocs) {
      if (!backupMembersById.get(entry.userId)?.isBot) basePlayerIds.add(entry.userId);
    }
    for (const entry of conversationAgg) {
      if (!backupMembersById.get(entry._id)?.isBot) basePlayerIds.add(entry._id);
    }
    for (const entry of eventQuotaDocs) {
      if (entry.hostUserId && !backupMembersById.get(entry.hostUserId)?.isBot) {
        basePlayerIds.add(entry.hostUserId);
      }
      if (entry.coHostUserId && !backupMembersById.get(entry.coHostUserId)?.isBot) {
        basePlayerIds.add(entry.coHostUserId);
      }
    }

    const includeGlobalOnlyIfKnown = (userId: string): boolean => {
      if (basePlayerIds.size === 0) return true;
      return basePlayerIds.has(userId);
    };

    const userDailyById = new Map<string, PlayerDailyAggregate>();
    userDailyAgg.forEach((entry) => userDailyById.set(entry._id, entry));

    const timezoneById = new Map<string, string>();
    for (const entry of userTimezoneDocs) {
      if (!includeGlobalOnlyIfKnown(entry.discordId)) continue;
      timezoneById.set(
        entry.discordId,
        `${entry.timezone}${Number.isFinite(entry.timezoneOffsetMinutes) ? ` (offset ${entry.timezoneOffsetMinutes})` : ""}`,
      );
    }

    const departmentsById = new Map<string, PlayerDepartmentSummary[]>();
    for (const entry of departmentDocs) {
      if (!includeGlobalOnlyIfKnown(entry.discordId)) continue;
      const list = departmentsById.get(entry.discordId) ?? [];
      list.push({
        department: entry.department,
        subDepartment: entry.subDepartment,
        rank: entry.rank,
      });
      departmentsById.set(entry.discordId, list);
    }

    const casesById = new Map<string, PlayerCaseSummary>();
    for (const entry of caseDocs) {
      if (!includeGlobalOnlyIfKnown(entry.userId)) continue;
      const infractions = Array.isArray(entry.infractions) ? entry.infractions : [];
      const infractionTotal = infractions.reduce((sum, item: any) => {
        return sum + Number(item?.count ?? 0);
      }, 0);
      const latestInfractionAt = infractions.reduce<Date | undefined>((latest, item: any) => {
        const value = item?.timestamp ? new Date(item.timestamp) : undefined;
        if (!value || Number.isNaN(value.getTime())) return latest;
        if (!latest) return value;
        return value > latest ? value : latest;
      }, undefined);
      casesById.set(entry.userId, {
        infractionTotal,
        infractionEntries: infractions.length,
        latestInfractionAt,
      });
    }

    const moderationById = new Map<string, PlayerModerationSummary>();
    for (const entry of moderationDocs) {
      moderationById.set(entry.userId, {
        warningTotal: getWarningTotal(entry.warnings),
        punishmentTotal: Array.isArray(entry.punishments) ? entry.punishments.length : 0,
        notesLength: String(entry.notes ?? "").trim().length,
      });
    }

    const conversationById = new Map<string, PlayerConversationAggregate>();
    conversationAgg.forEach((entry) => conversationById.set(entry._id, entry));

    const quotaById = new Map<string, PlayerQuotaSummary>();
    for (const entry of eventQuotaDocs) {
      if (entry.hostUserId) {
        const current = quotaById.get(entry.hostUserId) ?? { hosted: 0, coHosted: 0 };
        current.hosted += 1;
        quotaById.set(entry.hostUserId, current);
      }
      if (entry.coHostUserId) {
        const current = quotaById.get(entry.coHostUserId) ?? { hosted: 0, coHosted: 0 };
        current.coHosted += 1;
        quotaById.set(entry.coHostUserId, current);
      }
    }

    const eidById = new Map<string, PlayerEidSummary>();
    for (const entry of eidProfiles as any[]) {
      if (!includeGlobalOnlyIfKnown(entry.userId)) continue;
      const firstName = String(entry.firstName ?? "").trim();
      const lastName = String(entry.lastName ?? "").trim();
      const fullName = [firstName, lastName].filter(Boolean).join(" ").trim() || undefined;
      const profileKinds = Object.entries(entry.profiles ?? {})
        .filter(([, value]) => Boolean(value))
        .map(([key]) => key);
      const lastKind = entry.lastEid?.kind ? String(entry.lastEid.kind) : undefined;
      const lastExpiresAt = entry.lastEid?.expiresAt ? new Date(entry.lastEid.expiresAt) : undefined;
      eidById.set(entry.userId, {
        fullName,
        profileKinds,
        lastKind,
        lastExpiresAt,
      });
    }

    const statsById = new Map(
      userStatsDocs.map((entry) => [entry.userId, entry]),
    );

    const maxMessages = Math.max(0, ...userStatsDocs.map((entry) => entry.messageAllTime ?? 0));
    const maxVoice = Math.max(0, ...userStatsDocs.map((entry) => entry.voiceSecondsAllTime ?? 0));
    const maxEvents = Math.max(0, ...userStatsDocs.map((entry) => entry.eventAllTime ?? 0));
    const activeMetricCount = [maxMessages, maxVoice, maxEvents].filter((value) => value > 0).length || 1;

    const playerIds = new Set<string>();
    for (const userId of basePlayerIds) playerIds.add(userId);
    for (const userId of timezoneById.keys()) playerIds.add(userId);
    for (const userId of departmentsById.keys()) playerIds.add(userId);
    for (const userId of casesById.keys()) playerIds.add(userId);
    for (const userId of eidById.keys()) playerIds.add(userId);

    const rankedPlayers: PlayerScore[] = Array.from(playerIds).map((userId) => {
      const stats = statsById.get(userId);
      const messageAllTime = stats?.messageAllTime ?? 0;
      const voiceSecondsAllTime = stats?.voiceSecondsAllTime ?? 0;
      const eventAllTime = stats?.eventAllTime ?? 0;
      const score =
        (normalizeScore(messageAllTime, maxMessages) +
          normalizeScore(voiceSecondsAllTime, maxVoice) +
          normalizeScore(eventAllTime, maxEvents)) /
        activeMetricCount;
      return {
        userId,
        score,
        messageAllTime,
        voiceSecondsAllTime,
        eventAllTime,
      };
    });

    rankedPlayers.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.eventAllTime !== a.eventAllTime) return b.eventAllTime - a.eventAllTime;
      if (b.messageAllTime !== a.messageAllTime) return b.messageAllTime - a.messageAllTime;
      return b.voiceSecondsAllTime - a.voiceSecondsAllTime;
    });

    const topCag = rankedPlayers[0];
    const topTen = rankedPlayers.slice(0, 10);

    const guildWeekTotals = guildDailyAgg[0] ?? {
      messageCount: 0,
      voiceSeconds: 0,
      eventParticipants: 0,
      eventCount: 0,
    };

    const lines: string[] = [];
    lines.push("# TF-A Player Data Snapshot");
    lines.push(`GeneratedAtUtc: ${formatDate(now)}`);
    lines.push(`GuildId: ${guildId}`);
    lines.push(`WeekWindowUtc: ${formatDate(week.start)} -> ${formatDate(week.endInclusive)}`);
    lines.push(`PlayersCovered: ${playerIds.size}`);
    lines.push(
      `MostCAG: ${topCag ? `<@${topCag.userId}> score=${topCag.score.toFixed(4)}` : "n/a"}`,
    );
    lines.push("");
    lines.push("## Schemas Included");
    lines.push(
      "CaseRecord, ConversationHistory, DepartmentMember, EidProfile, EventQuota (this week), GuildBackup, GuildDailyStats, UserModeration, UserDailyStats, UserStats, UserTimezone",
    );
    lines.push("");
    lines.push("## Guild Weekly Summary");
    lines.push(
      `GuildDailyStats(this week): messages=${guildWeekTotals.messageCount}, voiceSeconds=${guildWeekTotals.voiceSeconds}, eventParticipants=${guildWeekTotals.eventParticipants}, eventCount=${guildWeekTotals.eventCount}`,
    );
    lines.push(
      `EventQuota(this week): entries=${eventQuotaDocs.length}, hostClaims=${eventQuotaDocs.filter((x) => Boolean(x.hostUserId)).length}, coHostClaims=${eventQuotaDocs.filter((x) => Boolean(x.coHostUserId)).length}`,
    );
    lines.push(
      `LatestGuildBackup: takenAt=${formatDate((latestBackup as any)?.takenAt)}, members=${(latestBackup as any)?.counts?.members ?? 0}, roles=${(latestBackup as any)?.counts?.roles ?? 0}, channels=${(latestBackup as any)?.counts?.channels ?? 0}`,
    );
    lines.push("");
    lines.push("## Top 10 All-Around (Most CAG)");
    if (!topTen.length) {
      lines.push("No player statistics available.");
    } else {
      topTen.forEach((entry, idx) => {
        lines.push(
          `${idx + 1}. <@${entry.userId}> score=${entry.score.toFixed(4)} messages=${entry.messageAllTime} voiceSeconds=${entry.voiceSecondsAllTime} events=${entry.eventAllTime}`,
        );
      });
    }
    lines.push("");
    lines.push("## Player Records");

    for (const entry of rankedPlayers) {
      const userId = entry.userId;
      const backup = backupMembersById.get(userId);
      const userDaily = userDailyById.get(userId);
      const departments = departmentsById.get(userId) ?? [];
      const caseSummary = casesById.get(userId);
      const moderationSummary = moderationById.get(userId);
      const conversationSummary = conversationById.get(userId);
      const eidSummary = eidById.get(userId);
      const quotaSummary = quotaById.get(userId) ?? { hosted: 0, coHosted: 0 };
      const timezone = timezoneById.get(userId) ?? "n/a";

      const departmentLines = compactList(
        departments.map((dept) => {
          const sub = dept.subDepartment ? `/${dept.subDepartment}` : "";
          return `${dept.department}${sub} (${dept.rank})`;
        }),
      );

      lines.push(`### <@${userId}> (${userId})`);
      lines.push(
        `- Identity: tag=${backup?.tag ?? "n/a"}, username=${backup?.username ?? "n/a"}, nickname=${backup?.nickname ?? "n/a"}, joinedAt=${backup?.joinedAt ?? "n/a"}, roleCount=${backup?.rolesCount ?? 0}`,
      );
      lines.push(
        `- AllAroundScore: ${entry.score.toFixed(4)} | UserStats(all-time): messages=${entry.messageAllTime}, voiceSeconds=${entry.voiceSecondsAllTime}, events=${entry.eventAllTime}`,
      );
      lines.push(
        `- UserDailyStats(this week): messages=${userDaily?.messageCount ?? 0}, voiceSeconds=${userDaily?.voiceSeconds ?? 0}, eventParticipants=${userDaily?.eventParticipants ?? 0}, eventCount=${userDaily?.eventCount ?? 0}`,
      );
      lines.push(
        `- EventQuota(this week): hosted=${quotaSummary.hosted}, coHosted=${quotaSummary.coHosted}`,
      );
      lines.push(`- DepartmentMember: ${departmentLines}`);
      lines.push(`- UserTimezone: ${timezone}`);
      lines.push(
        `- UserModeration: warnings=${moderationSummary?.warningTotal ?? 0}, punishments=${moderationSummary?.punishmentTotal ?? 0}, notesLength=${moderationSummary?.notesLength ?? 0}`,
      );
      lines.push(
        `- CaseRecord: infractionTotal=${caseSummary?.infractionTotal ?? 0}, infractionEntries=${caseSummary?.infractionEntries ?? 0}, latestInfractionAt=${formatDate(caseSummary?.latestInfractionAt)}`,
      );
      lines.push(
        `- EidProfile: fullName=${eidSummary?.fullName ?? "n/a"}, profileKinds=${compactList(eidSummary?.profileKinds ?? [], 4)}, lastKind=${eidSummary?.lastKind ?? "n/a"}, lastExpiresAt=${formatDate(eidSummary?.lastExpiresAt)}`,
      );
      lines.push(
        `- ConversationHistory(guild): userMessages=${conversationSummary?.userMessages ?? 0}, assistantMessages=${conversationSummary?.assistantMessages ?? 0}, lastConversationAt=${formatDate(conversationSummary?.lastConversationAt)}`,
      );
      lines.push("");
    }

    return {
      title: `TF-A Player Data Snapshot (${guildId})`,
      content: lines.join("\n"),
      source: `internal://ai/player-data-snapshot/${guildId}`,
      tags: SNAPSHOT_TAGS,
      playerCount: playerIds.size,
    };
  }
}
