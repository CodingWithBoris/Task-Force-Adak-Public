/**
 * @file src/base/services/EventQuotaService.ts
 * @description Provides the event quota service service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import cron from "node-cron";
import CustomClient from "../classes/CustomClient";
import EventQuotaModel from "../schemas/EventQuota";
import IConfig from "../interfaces/IConfig";
import logger from "../../utils/logger";

type WeekStart = "monday" | "sunday";

const DEFAULT_CRON = "59 23 * * 0";

/**
 * @description Builds eligible role ids for service orchestration.
 * @param config - Input config required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildEligibleRoleIds(config: IConfig): string[] {
  const fromLogRoles = (config.logRoleIds ?? []).filter(Boolean);
  if (fromLogRoles.length) return fromLogRoles;
  const genre = config.RankGenre;
  return [
    genre?.NCO,
    genre?.SeniorNCO,
    genre?.Commissioned,
    genre?.Hicom,
  ].filter((id): id is string => Boolean(id));
}

/**
 * @description Retrieves week range for service orchestration.
 * @param date - Input date required to retrieve the required data.
 * @param weekStartsOn - Input week starts on required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getWeekRange(date: Date, weekStartsOn: WeekStart) {
  const start = new Date(date);
  const day = start.getDay();
  const offset = weekStartsOn === "sunday" ? day : (day + 6) % 7;
  start.setDate(start.getDate() - offset);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  end.setMilliseconds(-1);

  return { start, end };
}

/**
 * @description Handles mentions for service orchestration.
 * @param mentions - Input mentions required to run this routine.
 * @param maxLength - Input max length required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function chunkMentions(mentions: string[], maxLength = 1800): string[] {
  const chunks: string[] = [];
  let current = "";
  for (const mention of mentions) {
    const next = current ? `${current} ${mention}` : mention;
    if (next.length > maxLength) {
      if (current) chunks.push(current);
      current = mention;
    } else {
      current = next;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export default class EventQuotaService {
    /**
 * @description Initializes EventQuotaService with dependencies required for service orchestration.
 * @param client - Input client required to run this routine.
 */
constructor(private client: CustomClient) {
    const quotaConfig = this.client.config.eventQuota;
    if (!quotaConfig?.reportChannelId) {
      logger.warn("[EventQuota] reportChannelId missing; weekly quota reporting disabled.");
      return;
    }

    const cronExpr = quotaConfig.cron ?? DEFAULT_CRON;
    if (!cron.validate(cronExpr)) {
      logger.warn(`[EventQuota] Invalid cron expression "${cronExpr}" - skipping scheduling.`);
      return;
    }

    cron.schedule(
      cronExpr,
      () => this.runWeeklyReport().catch((err) => logger.error("[EventQuota] Weekly report failed", err)),
      { timezone: quotaConfig.timezone ?? "Etc/UTC" }
    );
  }

    /**
 * @description Runs weekly report for service orchestration.
 * @returns Resolves when the routine has finished.
 */
private async runWeeklyReport() {
    const quotaConfig = this.client.config.eventQuota;
    if (!quotaConfig?.reportChannelId) return;

    const roleIds = buildEligibleRoleIds(this.client.config);
    if (!roleIds.length) {
      logger.warn("[EventQuota] No eligible role IDs configured; skipping report.");
      return;
    }

    const guildId = this.client.config.guildId;
    const guild = await this.client.guilds.fetch(guildId);
    const channel = await guild.channels.fetch(quotaConfig.reportChannelId);
    if (!channel || !channel.isTextBased()) {
      logger.warn("[EventQuota] reportChannelId is not a text channel; skipping report.");
      return;
    }

    const weekStartsOn = quotaConfig.weekStartsOn ?? "monday";
    const { start, end } = getWeekRange(new Date(), weekStartsOn);
    const required = Math.max(1, quotaConfig.requiredPerWeek ?? 1);

    const members = await guild.members.fetch();
    const roleSet = new Set(roleIds);
    const eligibleMembers = members.filter(
      (member) => !member.user.bot && member.roles.cache.some((role) => roleSet.has(role.id))
    );

    const entries = await EventQuotaModel.find({
      guildId,
      eventTimestamp: { $gte: start, $lte: end },
    }).lean();

    const counts = new Map<string, number>();
    for (const entry of entries) {
      if (entry.hostUserId) {
        counts.set(entry.hostUserId, (counts.get(entry.hostUserId) ?? 0) + 1);
      }
      if (entry.coHostUserId && entry.coHostUserId !== entry.hostUserId) {
        counts.set(entry.coHostUserId, (counts.get(entry.coHostUserId) ?? 0) + 1);
      }
    }

    const missing = eligibleMembers.filter((member) => (counts.get(member.id) ?? 0) < required);
    const rangeLabel = `${start.toISOString().slice(0, 10)} - ${end.toISOString().slice(0, 10)}`;

    if (missing.size === 0) {
      await channel.send(`Weekly event quota (${rangeLabel}): everyone met the quota.`);
      return;
    }

    const mentions = missing.map((member) => `<@${member.id}>`);
    const chunks = chunkMentions(mentions);
    const header = `Weekly event quota (${rangeLabel}) - required ${required}:`;

    for (const [index, chunk] of chunks.entries()) {
      const prefix = index === 0 ? header : "Continued:";
      await channel.send(`${prefix}\n${chunk}`);
    }
  }
}
