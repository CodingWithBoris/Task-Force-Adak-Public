/**
 * @file src/events/guild/ChannelUpdateLog.ts
 * @description Handles the channel update log event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import {
  AuditLogEvent,
  ChannelType,
  Events,
  GuildBasedChannel,
  OverwriteType,
  PermissionOverwrites,
  ContainerBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
} from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import { sendModLog } from "../../utils/modLog";

/**
 * @description Handles type label for event handling.
 * @param type - Input type required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function channelTypeLabel(type: ChannelType): string {
  return ChannelType[type] ?? String(type);
}

/**
 * @description Formats perm list for event handling.
 * @param perms - Input perms required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatPermList(perms: readonly string[]): string {
  return perms.length ? perms.join(", ") : "None";
}

/**
 * @description Formats overwrite for event handling.
 * @param ow - Input ow required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatOverwrite(ow: PermissionOverwrites): string {
  const allow = formatPermList(ow.allow.toArray());
  const deny = formatPermList(ow.deny.toArray());
  return `Allow: ${allow} | Deny: ${deny}`;
}

/**
 * @description Handles label for event handling.
 * @param ow - Input ow required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function overwriteLabel(ow: PermissionOverwrites): string {
  if (ow.type === OverwriteType.Role) return `<@&${ow.id}>`;
  return `<@${ow.id}>`;
}

/**
 * @description Builds overwrite diffs for event handling.
 * @param oldChannel - Input old channel required to build the required output.
 * @param newChannel - Input new channel required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildOverwriteDiffs(
  oldChannel: GuildBasedChannel,
  newChannel: GuildBasedChannel
): string[] {
  if (
    !("permissionOverwrites" in oldChannel) ||
    !("permissionOverwrites" in newChannel)
  ) {
    return [];
  }

  const oldOverwrites = oldChannel.permissionOverwrites.cache;
  const newOverwrites = newChannel.permissionOverwrites.cache;

  const oldMap = new Map(oldOverwrites.map((ow) => [ow.id, ow]));
  const newMap = new Map(newOverwrites.map((ow) => [ow.id, ow]));
  const diffs: string[] = [];

  for (const [id, newOw] of newMap) {
    if (!oldMap.has(id)) {
      diffs.push(`Added overwrite for ${overwriteLabel(newOw)}: ${formatOverwrite(newOw)}`);
    }
  }

  for (const [id, oldOw] of oldMap) {
    if (!newMap.has(id)) {
      diffs.push(`Removed overwrite for ${overwriteLabel(oldOw)}: ${formatOverwrite(oldOw)}`);
    }
  }

  for (const [id, newOw] of newMap) {
    const oldOw = oldMap.get(id);
    if (!oldOw) continue;

    if (
      oldOw.allow.bitfield !== newOw.allow.bitfield ||
      oldOw.deny.bitfield !== newOw.deny.bitfield
    ) {
      diffs.push(
        `Updated overwrite for ${overwriteLabel(newOw)}: ` +
          `Allow ${formatPermList(oldOw.allow.toArray())} -> ${formatPermList(
            newOw.allow.toArray()
          )}; ` +
          `Deny ${formatPermList(oldOw.deny.toArray())} -> ${formatPermList(
            newOw.deny.toArray()
          )}`
      );
    }
  }

  return diffs;
}

export default class ChannelUpdateLog extends Event {
    /**
 * @description Initializes ChannelUpdateLog with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.ChannelUpdate,
      description: "Logs channel updates and permission changes.",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param oldChannel - Input old channel required to execute the routine.
 * @param newChannel - Input new channel required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
public async Execute(oldChannel: GuildBasedChannel, newChannel: GuildBasedChannel) {
    const client = this.client as CustomClient;
    if (!newChannel.guild) return;

    const changes: string[] = [];

    if ("name" in oldChannel && "name" in newChannel && oldChannel.name !== newChannel.name) {
      changes.push(`Name: "${oldChannel.name}" -> "${newChannel.name}"`);
    }
    if (oldChannel.type !== newChannel.type) {
      changes.push(
        `Type: ${channelTypeLabel(oldChannel.type)} -> ${channelTypeLabel(newChannel.type)}`
      );
    }
    if (
      "parentId" in oldChannel &&
      "parentId" in newChannel &&
      oldChannel.parentId !== newChannel.parentId
    ) {
      changes.push(
        `Category: ${
          oldChannel.parentId ? `<#${oldChannel.parentId}>` : "None"
        } -> ${newChannel.parentId ? `<#${newChannel.parentId}>` : "None"}`
      );
    }
    if ("topic" in oldChannel && "topic" in newChannel && oldChannel.topic !== newChannel.topic) {
      changes.push(`Topic: ${oldChannel.topic ?? "None"} -> ${newChannel.topic ?? "None"}`);
    }
    if ("nsfw" in oldChannel && "nsfw" in newChannel && oldChannel.nsfw !== newChannel.nsfw) {
      changes.push(`NSFW: ${oldChannel.nsfw ? "Yes" : "No"} -> ${newChannel.nsfw ? "Yes" : "No"}`);
    }
    if (
      "rateLimitPerUser" in oldChannel &&
      "rateLimitPerUser" in newChannel &&
      oldChannel.rateLimitPerUser !== newChannel.rateLimitPerUser
    ) {
      changes.push(
        `Slowmode: ${oldChannel.rateLimitPerUser ?? 0}s -> ${
          newChannel.rateLimitPerUser ?? 0
        }s`
      );
    }
    if ("bitrate" in oldChannel && "bitrate" in newChannel && oldChannel.bitrate !== newChannel.bitrate) {
      changes.push(`Bitrate: ${oldChannel.bitrate ?? "Unknown"} -> ${newChannel.bitrate ?? "Unknown"}`);
    }
    if ("userLimit" in oldChannel && "userLimit" in newChannel && oldChannel.userLimit !== newChannel.userLimit) {
      changes.push(`User Limit: ${oldChannel.userLimit ?? 0} -> ${newChannel.userLimit ?? 0}`);
    }
    if ("rtcRegion" in oldChannel && "rtcRegion" in newChannel && oldChannel.rtcRegion !== newChannel.rtcRegion) {
      changes.push(
        `RTC Region: ${oldChannel.rtcRegion ?? "Auto"} -> ${newChannel.rtcRegion ?? "Auto"}`
      );
    }

    const overwriteDiffs = buildOverwriteDiffs(oldChannel, newChannel);
    if (changes.length === 0 && overwriteDiffs.length === 0) return;

    let executorLine = "Updated By: Unknown";
    try {
      const logs = await newChannel.guild.fetchAuditLogs({ limit: 10 });
      const relevant = new Set([
        AuditLogEvent.ChannelUpdate,
        AuditLogEvent.ChannelOverwriteCreate,
        AuditLogEvent.ChannelOverwriteDelete,
        AuditLogEvent.ChannelOverwriteUpdate,
      ]);
    const entry = logs.entries.find((log) => {
      if (!relevant.has(log.action)) return false;
      if (!log.targetId || log.targetId !== newChannel.id) return false;
      return Date.now() - log.createdTimestamp < 15_000;
    });
      if (entry?.executor) {
        executorLine = `Updated By: ${entry.executor.tag} (${entry.executor.id})`;
      }
    } catch {
      // ignore audit log failures
    }

    const header = new TextDisplayBuilder().setContent("# Channel Updated");
    const details = new TextDisplayBuilder().setContent(
      [
        `Channel: ${newChannel.name} (${channelTypeLabel(newChannel.type)})`,
        `Channel ID: ${newChannel.id}`,
        `Category: ${
          "parentId" in newChannel && newChannel.parentId ? `<#${newChannel.parentId}>` : "None"
        }`,
        executorLine,
        `At: <t:${Math.floor(Date.now() / 1000)}:F>`,
      ].join("\n")
    );
    const changesBlock = new TextDisplayBuilder().setContent(
      `## Changes\n${changes.length ? changes.map((line) => `- ${line}`).join("\n") : "- None"}`
    );
    const permissionBlock = overwriteDiffs.length
      ? new TextDisplayBuilder().setContent(
          `## Permission Changes\n${overwriteDiffs.map((line) => `- ${line}`).join("\n")}`
        )
      : null;

    const divider = new SeparatorBuilder().setDivider(true).setSpacing(1);
    const container = new ContainerBuilder()
      .addTextDisplayComponents(header)
      .addSeparatorComponents(divider)
      .addTextDisplayComponents(details)
      .addSeparatorComponents(divider)
      .addTextDisplayComponents(changesBlock);

    if (permissionBlock) {
      container.addSeparatorComponents(divider).addTextDisplayComponents(permissionBlock);
    }

    await sendModLog(client, "channelLog", { components: [container] });
  }
}
