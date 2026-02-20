/**
 * @file src/base/services/GuildBackupService.ts
 * @description Provides the guild backup service service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import cron from "node-cron";
import {
  AnyThreadChannel,
  ChannelType,
  Events,
  Guild,
  GuildBasedChannel,
  PermissionOverwrites,
} from "discord.js";
import CustomClient from "../classes/CustomClient";
import GuildBackupModel, {
  GuildBackupChannel,
  GuildBackupData,
  GuildBackupEmoji,
  GuildBackupMember,
  GuildBackupOverwrite,
  GuildBackupRole,
  GuildBackupSticker,
} from "../schemas/GuildBackup";
import logger from "../../utils/logger";

const DEFAULT_CRON = "0 0 * * *";
const DEFAULT_RETENTION_DAYS = 30;

/**
 * @description Handles overwrites for service orchestration.
 * @param overwrites - Input overwrites required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function serializeOverwrites(overwrites: PermissionOverwrites[]): GuildBackupOverwrite[] {
  return overwrites.map((ow) => ({
    id: ow.id,
    type: ow.type,
    allow: ow.allow.bitfield.toString(),
    deny: ow.deny.bitfield.toString(),
  }));
}

/**
 * @description Builds channel snapshot for service orchestration.
 * @param channel - Input channel required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildChannelSnapshot(channel: GuildBasedChannel | AnyThreadChannel): GuildBackupChannel {
  const permissionOverwrites =
    "permissionOverwrites" in channel
      ? serializeOverwrites(channel.permissionOverwrites.cache.map((ow) => ow))
      : [];

  const snapshot: GuildBackupChannel = {
    id: channel.id,
    name: channel.name,
    type: channel.type,
    typeLabel: ChannelType[channel.type] ?? String(channel.type),
    parentId: "parentId" in channel ? channel.parentId : null,
    position: "rawPosition" in channel ? channel.rawPosition : 0,
    permissionOverwrites,
  };

  if ("topic" in channel) snapshot.topic = channel.topic ?? null;
  if ("nsfw" in channel) snapshot.nsfw = Boolean(channel.nsfw);
  if ("rateLimitPerUser" in channel)
    snapshot.rateLimitPerUser = channel.rateLimitPerUser ?? 0;
  if ("bitrate" in channel) snapshot.bitrate = channel.bitrate ?? null;
  if ("userLimit" in channel) snapshot.userLimit = channel.userLimit ?? null;
  if ("rtcRegion" in channel) snapshot.rtcRegion = channel.rtcRegion ?? null;
  if ("defaultAutoArchiveDuration" in channel)
    snapshot.defaultAutoArchiveDuration = channel.defaultAutoArchiveDuration ?? null;
  if ("flags" in channel && channel.flags)
    snapshot.flags = channel.flags.bitfield.toString();

  return snapshot;
}

export default class GuildBackupService {
  private running = false;
  private retryTimer: NodeJS.Timeout | null = null;

    /**
 * @description Initializes GuildBackupService with dependencies required for service orchestration.
 * @param client - Input client required to run this routine.
 */
constructor(private client: CustomClient) {
    const cfg = this.client.config.guildBackup;
    if (!cfg?.enabled) {
      logger.info("[GuildBackup] Backup disabled in config.");
      return;
    }

    const cronExpr = cfg.cron ?? DEFAULT_CRON;
    if (!cron.validate(cronExpr)) {
      logger.warn(`[GuildBackup] Invalid cron expression "${cronExpr}" - skipping scheduling.`);
      return;
    }

    cron.schedule(cronExpr, () =>
      this.runBackup("scheduled").catch((err) =>
        logger.error("[GuildBackup] Scheduled backup failed", err)
      )
    );

    if (cfg.runOnStart) {
      if (this.client.isReady()) {
        this.runBackup("startup").catch((err) =>
          logger.error("[GuildBackup] Startup backup failed", err)
        );
      } else {
        this.client.once(Events.ClientReady, () => {
          this.runBackup("startup").catch((err) =>
            logger.error("[GuildBackup] Startup backup failed", err)
          );
        });
      }
    }
  }

    /**
 * @description Runs backup for service orchestration.
 * @param source - Input source required to run the routine.
 * @returns Resolves when the routine has finished.
 */
public async runBackup(source: "scheduled" | "startup" | "manual" = "scheduled") {
    if (this.running) return;
    this.running = true;

    try {
      if (!this.client.isReady()) {
        logger.warn("[GuildBackup] Client not ready; skipping backup.");
        return;
      }

      const cfg = this.client.config.guildBackup;
      if (!cfg?.enabled) return;

      const guild = await this.client.guilds.fetch(this.client.config.guildId);
      await guild.fetch();

      const data = await this.buildSnapshot(guild);
      const counts = {
        roles: data.roles.length,
        channels: data.channels.length,
        members: data.members.length,
        emojis: data.emojis.length,
        stickers: data.stickers.length,
      };

      await GuildBackupModel.create({
        guildId: guild.id,
        takenAt: new Date(),
        source,
        counts,
        data,
      });

      await this.pruneBackups(guild.id);

      logger.info(
        `[GuildBackup] Saved backup (${source}). Roles: ${counts.roles}, Channels: ${counts.channels}, Members: ${counts.members}`
      );
    } catch (err) {
      logger.error("[GuildBackup] Failed to create backup", err);
      const delayMs = getRetryDelayMs(err, 30_000);
      if (delayMs > 0) {
        this.scheduleRetry(source, delayMs);
      }
    } finally {
      this.running = false;
    }
  }

    /**
 * @description Handles backups for service orchestration.
 * @param guildId - Input guild id required to run this routine.
 * @returns Resolves when the routine has finished.
 */
private async pruneBackups(guildId: string) {
    const cfg = this.client.config.guildBackup;
    if (!cfg?.enabled) return;

    const retentionDays = Math.max(1, cfg.retentionDays ?? DEFAULT_RETENTION_DAYS);
    const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    const result = await GuildBackupModel.deleteMany({
      guildId,
      takenAt: { $lt: cutoff },
    });

    if (result.deletedCount) {
      logger.info(`[GuildBackup] Pruned ${result.deletedCount} old backups.`);
    }
  }

    /**
 * @description Builds snapshot for service orchestration.
 * @param guild - Input guild required to build the required output.
 * @returns Resolves when the routine has finished.
 */
private async buildSnapshot(guild: Guild): Promise<GuildBackupData> {
    const cfg = this.client.config.guildBackup;
    const includeThreads = cfg?.includeThreads ?? false;
    const includeBots = cfg?.includeBots ?? true;
    const includeEmojis = cfg?.includeEmojis ?? true;
    const includeStickers = cfg?.includeStickers ?? true;

    await guild.members.fetch();
    await guild.roles.fetch();
    await guild.channels.fetch();

    if (includeEmojis) await guild.emojis.fetch().catch(() => null);
    if (includeStickers) await guild.stickers.fetch().catch(() => null);

    const roles: GuildBackupRole[] = guild.roles.cache.map((role) => ({
      id: role.id,
      name: role.name,
      color: role.color,
      hoist: role.hoist,
      position: role.position,
      permissions: role.permissions.bitfield.toString(),
      managed: role.managed,
      mentionable: role.mentionable,
      unicodeEmoji: role.unicodeEmoji ?? null,
      iconURL: role.iconURL() ?? null,
      tags: role.tags
        ? {
            botId: role.tags.botId ?? null,
            integrationId: role.tags.integrationId ?? null,
            premiumSubscriberRole: role.tags.premiumSubscriberRole ?? null,
            subscriptionListingId: role.tags.subscriptionListingId ?? null,
            availableForPurchase: role.tags.availableForPurchase ?? null,
            guildConnections: role.tags.guildConnections ?? null,
          }
        : null,
    }));

    const channels = guild.channels.cache
      .filter((channel) => {
        if (includeThreads) return true;
        return !("isThread" in channel && typeof channel.isThread === "function" && channel.isThread());
      })
      .map((channel) => buildChannelSnapshot(channel));

    if (includeThreads) {
      try {
        const activeThreads = await guild.channels.fetchActiveThreads();
        activeThreads.threads.forEach((thread) => {
          channels.push(buildChannelSnapshot(thread));
        });
      } catch (err) {
        logger.warn("[GuildBackup] Failed to fetch active threads", err);
      }
    }

    const members: GuildBackupMember[] = guild.members.cache
      .filter((member) => (includeBots ? true : !member.user.bot))
      .map((member) => ({
        id: member.id,
        username: member.user.username,
        tag: member.user.tag,
        nickname: member.nickname ?? null,
        roles: member.roles.cache
          .filter((role) => role.id !== guild.id)
          .map((role) => role.id),
        joinedAt: member.joinedAt ? member.joinedAt.toISOString() : null,
        pending: member.pending ?? false,
        communicationDisabledUntil: member.communicationDisabledUntil
          ? member.communicationDisabledUntil.toISOString()
          : null,
        isBot: member.user.bot,
      }));

    const emojis: GuildBackupEmoji[] = includeEmojis
      ? guild.emojis.cache.map((emoji) => ({
          id: emoji.id,
          name: emoji.name ?? null,
          animated: emoji.animated ?? false,
          url: emoji.url,
        }))
      : [];

    const stickers: GuildBackupSticker[] = includeStickers
      ? guild.stickers.cache.map((sticker) => ({
          id: sticker.id,
          name: sticker.name,
          description: sticker.description ?? null,
          tags: sticker.tags ?? "",
          formatType: sticker.format,
        }))
      : [];

    return {
      guild: {
        id: guild.id,
        name: guild.name,
        ownerId: guild.ownerId ?? null,
        iconURL: guild.iconURL() ?? null,
        bannerURL: guild.bannerURL() ?? null,
        description: guild.description ?? null,
        preferredLocale: guild.preferredLocale ?? null,
        nsfwLevel: guild.nsfwLevel,
        verificationLevel: guild.verificationLevel,
        defaultMessageNotifications: guild.defaultMessageNotifications,
        explicitContentFilter: guild.explicitContentFilter,
        mfaLevel: guild.mfaLevel,
        afkChannelId: guild.afkChannelId ?? null,
        afkTimeout: guild.afkTimeout,
        systemChannelId: guild.systemChannelId ?? null,
        rulesChannelId: guild.rulesChannelId ?? null,
        publicUpdatesChannelId: guild.publicUpdatesChannelId ?? null,
      },
      roles,
      channels,
      members,
      emojis,
      stickers,
    };
  }

    /**
 * @description Handles retry for service orchestration.
 * @param source - Input source required to run this routine.
 * @param delayMs - Input delay ms required to run this routine.
 * @returns Returns the computed result for this routine.
 */
private scheduleRetry(source: "scheduled" | "startup" | "manual", delayMs: number) {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
    }
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.runBackup(source).catch((err) =>
        logger.error("[GuildBackup] Retry failed", err)
      );
    }, delayMs);
    logger.warn(`[GuildBackup] Retrying backup in ${Math.round(delayMs / 1000)}s.`);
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
