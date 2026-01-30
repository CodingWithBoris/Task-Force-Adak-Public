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

function channelTypeLabel(type: ChannelType): string {
  return ChannelType[type] ?? String(type);
}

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

export default class ChannelCreateLog extends Event {
  constructor(client: CustomClient) {
    super(client, {
      name: Events.ChannelCreate,
      description: "Logs channel creations.",
      once: false,
    });
  }

  public async Execute(channel: GuildBasedChannel) {
    const client = this.client as CustomClient;
    if (!channel.guild) return;

    let executorLine = "Created By: Unknown";
    try {
      const logs = await channel.guild.fetchAuditLogs({
        type: AuditLogEvent.ChannelCreate,
        limit: 5,
      });
      const entry = logs.entries.find(
        (log) => log.target?.id === channel.id && Date.now() - log.createdTimestamp < 15_000
      );
      if (entry?.executor) {
        executorLine = `Created By: ${entry.executor.tag} (${entry.executor.id})`;
      }
    } catch {
      // ignore audit log failures
    }

    const header = new TextDisplayBuilder().setContent("# Channel Created");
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
