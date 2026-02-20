/**
 * @file src/events/guild/MessageDeleteLog.ts
 * @description Handles the message delete log event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import {
  ContainerBuilder,
  Events,
  Message,
  SectionBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import { sendModLog } from "../../utils/modLog";

/**
 * @description Handles logic for event handling.
 * @param text - Input text required to run this routine.
 * @param max - Input max required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function truncate(text: string, max = 1500): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}...`;
}

export default class MessageDeleteLog extends Event {
    /**
 * @description Initializes MessageDeleteLog with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageDelete,
      description: "Logs deleted messages.",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param message - Input message required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
public async Execute(message: Message) {
    const client = this.client as CustomClient;
    if (!message.guild || !message.channelId) return;
    if (message.author?.bot) return;

    const modLogIds = Object.values(client.config.modLogChannelIds ?? {}).map((id) => String(id));
    if (modLogIds.includes(message.channelId)) return;

    const authorTag = message.author ? `${message.author.tag}` : "Unknown";
    const authorId = message.author?.id ?? "Unknown";
    const createdAt = message.createdTimestamp
      ? `<t:${Math.floor(message.createdTimestamp / 1000)}:F>`
      : "Unknown";
    const deletedAt = `<t:${Math.floor(Date.now() / 1000)}:F>`;
    const content =
      message.content && message.content.trim().length > 0
        ? truncate(message.content)
        : "No content (or not cached).";
    const attachments =
      message.attachments.size > 0
        ? message.attachments.map((att) => att.url).join("\n")
        : "None";

    const header = new TextDisplayBuilder().setContent(`# Message Deleted\n-# ${createdAt} – ${deletedAt}`);
    const detailsText = new TextDisplayBuilder().setContent(
      [
        `User: <@${authorId}> (${authorId})`,
        `Channel: <#${message.channelId}>`,
        `Message ID: ${message.id}`,
      ].join("\n")
    );
    const detailsSection = new SectionBuilder().addTextDisplayComponents(detailsText);
    if (message.author) {
      detailsSection.setThumbnailAccessory(
        new ThumbnailBuilder().setURL(message.author.displayAvatarURL())
      );
    }
    const beforeBlock = new TextDisplayBuilder().setContent(
      `## Deleted Content:\n\`\`\`${content}\`\`\`${attachments}`
    );

    const divider = new SeparatorBuilder().setDivider(true).setSpacing(1);

    const container = new ContainerBuilder()
      .addTextDisplayComponents(header)
      .addSeparatorComponents(divider)
      .addSectionComponents(detailsSection)
      .addSeparatorComponents(divider)
      .addTextDisplayComponents(beforeBlock)

    await sendModLog(client, "messageLog", { components: [container] });
  }
}
