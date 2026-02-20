/**
 * @file src/events/guild/ChannelDeleteLog.ts
 * @description Handles the channel delete log event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import {
  AuditLogEvent,
  ChannelType,
  ContainerBuilder,
  Events,
  GuildBasedChannel,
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
 * @description Retrieves channel details for event handling.
 * @param channel - Input channel required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getChannelDetails(channel: GuildBasedChannel): string[] {
  const details: string[] = [];

  if ("topic" in channel) {
    details.push(`Topic: ${channel.topic ?? "None"}`);
  }
  if ("nsfw" in channel) {
    details.push(`NSFW: ${channel.nsfw ? "Yes" : "No"}`);
  }
  if ("rateLimitPerUser" in channel) {
    details.push(`Slowmode: ${channel.rateLimitPerUser ?? 0}s`);
  }
  if ("bitrate" in channel) {
    details.push(`Bitrate: ${channel.bitrate ?? "Unknown"}`);
  }
  if ("userLimit" in channel) {
    details.push(`User Limit: ${channel.userLimit ?? 0}`);
  }

  return details;
}

export default class ChannelDeleteLog extends Event {
    /**
 * @description Initializes ChannelDeleteLog with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.ChannelDelete,
      description: "Logs channel deletions.",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param channel - Input channel required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
public async Execute(channel: GuildBasedChannel) {
    const client = this.client as CustomClient;
    if (!channel.guild) return;

    let executorLine = "Deleted By: Unknown";
    try {
      const logs = await channel.guild.fetchAuditLogs({
        type: AuditLogEvent.ChannelDelete,
        limit: 5,
      });
      const entry = logs.entries.find(
        (log) => log.target?.id === channel.id && Date.now() - log.createdTimestamp < 15_000
      );
      if (entry?.executor) {
        executorLine = `Deleted By: ${entry.executor.tag} (${entry.executor.id})`;
      }
    } catch {
      // ignore audit log failures
    }

    const header = new TextDisplayBuilder().setContent("# Channel Deleted");
    const details = new TextDisplayBuilder().setContent(
      [
        `Channel: ${channel.name} (${channelTypeLabel(channel.type)})`,
        `Channel ID: ${channel.id}`,
        `Category: ${
          "parentId" in channel && channel.parentId ? `<#${channel.parentId}>` : "None"
        }`,
        executorLine,
        `At: <t:${Math.floor(Date.now() / 1000)}:F>`,
      ].join("\n")
    );
    const extraDetails = getChannelDetails(channel);
    const detailBlock = new TextDisplayBuilder().setContent(
      `## Details\n${extraDetails.length ? extraDetails.join("\n") : "None"}`
    );

    const divider = new SeparatorBuilder().setDivider(true).setSpacing(1);
    const container = new ContainerBuilder()
      .addTextDisplayComponents(header)
      .addSeparatorComponents(divider)
      .addTextDisplayComponents(details)
      .addSeparatorComponents(divider)
      .addTextDisplayComponents(detailBlock);

    await sendModLog(client, "channelLog", { components: [container] });
  }
}
