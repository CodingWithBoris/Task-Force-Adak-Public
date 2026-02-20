/**
 * @file src/scripts/testEventQuotaReport.ts
 * @description Provides the test event quota report maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import { Client, Events, GatewayIntentBits, GuildTextBasedChannel } from "discord.js";
import logger from "../utils/logger";
import IConfig from "../base/interfaces/IConfig";
import EventQuotaModel from "../base/schemas/EventQuota";
import mongoose from "mongoose";
import { loadConfig } from "../utils/configLoader";

type WeekStart = "monday" | "sunday";

const config: IConfig = loadConfig();

/**
 * @description Handles logic for maintenance script execution.
 * @returns Completes after applying side effects for this routine.
 */
async function main(): Promise<void> {
  const token =
    process.env.TOKEN ||
    process.env.DISCORD_TOKEN ||
    config.token;

  if (!token) {
    throw new Error("Missing token. Set TOKEN/DISCORD_TOKEN or config.token.");
  }

  const reportChannelId = config.eventQuota?.reportChannelId;
  if (!reportChannelId) {
    throw new Error("eventQuota.reportChannelId is missing in config.json.");
  }

  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  });

  client.once(Events.ClientReady, async () => {
    try {
      if (!config.mongoURI) {
        throw new Error("config.mongoURI is missing.");
      }
      await mongoose.connect(config.mongoURI);

      const guildId = config.guildId;
      if (!guildId) {
        throw new Error("config.guildId is missing.");
      }

      const channel = await client.channels.fetch(reportChannelId);
      if (!channel || !channel.isTextBased() || channel.isDMBased()) {
        throw new Error("reportChannelId is not a guild text channel.");
      }
      const textChannel = channel as GuildTextBasedChannel;

      const required = Math.max(1, config.eventQuota?.requiredPerWeek ?? 1);
      const weekStartsOn = (config.eventQuota?.weekStartsOn ?? "monday") as WeekStart;

      const roleIds = buildEligibleRoleIds(config);
      if (!roleIds.length) {
        throw new Error("No eligible role IDs configured (logRoleIds or RankGenre).");
      }

      const guild = await client.guilds.fetch(guildId);
      const members = await guild.members.fetch();
      const roleSet = new Set(roleIds);
      const eligibleMembers = members.filter(
        (member) => !member.user.bot && member.roles.cache.some((role) => roleSet.has(role.id))
      );

      const { start, end } = getWeekRange(new Date(), weekStartsOn);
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
        await textChannel.send(`Event quota test (${rangeLabel}): everyone met the quota.`);
        logger.info("[testEventQuotaReport] Everyone met quota.");
        return;
      }

      const mentions = missing.map((member) => `<@${member.id}>`);
      const chunks = chunkMentions(mentions);
      const header = `Event quota test (${rangeLabel}) - required ${required}:`;

      for (const [index, chunk] of chunks.entries()) {
        const prefix = index === 0 ? header : "Continued:";
        await textChannel.send(`${prefix}\n${chunk}`);
      }

      logger.info(
        `[testEventQuotaReport] Sent missing list (${missing.size} member(s)).`
      );
    } catch (err) {
      logger.error("[testEventQuotaReport] Failed to send test message", err);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect().catch(() => null);
      client.destroy();
    }
  });

  await client.login(token);
}

main().catch((err) => {
  logger.error("[testEventQuotaReport] Unhandled error", err);
  process.exit(1);
});

/**
 * @description Builds eligible role ids for maintenance script execution.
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
 * @description Retrieves week range for maintenance script execution.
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
 * @description Handles mentions for maintenance script execution.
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
