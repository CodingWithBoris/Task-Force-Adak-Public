/**
 * @file src/events/guild/MessageUpdateLog.ts
 * @description Handles the message update log event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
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

export default class MessageUpdateLog extends Event {
    /**
 * @description Initializes MessageUpdateLog with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageUpdate,
      description: "Logs edited messages.",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param oldMessage - Input old message required to execute the routine.
 * @param newMessage - Input new message required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
public async Execute(oldMessage: Message, newMessage: Message) {
    const client = this.client as CustomClient;
    if (!newMessage.guild || !newMessage.channelId) return;

    const author = newMessage.author ?? oldMessage.author;
    if (author?.bot) return;

    const modLogIds = Object.values(client.config.modLogChannelIds ?? {}).map((id) => String(id));
    if (modLogIds.includes(newMessage.channelId)) return;

    const before = oldMessage.content ?? "";
    const after = newMessage.content ?? "";

    if (before === after) return;
    const createdAt = oldMessage.createdTimestamp
      ? `<t:${Math.floor(oldMessage.createdTimestamp / 1000)}:F>`
      : "Unknown";
    const editedAt = newMessage.editedTimestamp
      ? `<t:${Math.floor(newMessage.editedTimestamp / 1000)}:F>`
      : `<t:${Math.floor(Date.now() / 1000)}:F>`;

    const header = new TextDisplayBuilder().setContent(
      `# [Message Edited](${newMessage.url})\n-# ${createdAt} – ${editedAt}`
    );
    const detailsText = new TextDisplayBuilder().setContent(
      [
        `User: ${author ? `${author.tag} (${author.id})` : "Unknown"}`,
        `Channel: <#${newMessage.channelId}>`,
        `Message ID: ${newMessage.id}`,
      ].join("\n")
    );
    const detailsSection = new SectionBuilder().addTextDisplayComponents(detailsText);
    if (author) {
      detailsSection.setThumbnailAccessory(
        new ThumbnailBuilder().setURL(author.displayAvatarURL())
      );
    }
    const beforeBlock = new TextDisplayBuilder().setContent(
      `## Before\n\`\`\`${before.trim().length ? truncate(before) : "No content (or not cached)."}\`\`\``,
    );
    const afterBlock = new TextDisplayBuilder().setContent(
      `## After\n\`\`\`${
        after.trim().length ? truncate(after) : "No content."
      }\`\`\``
    );

    const divider = new SeparatorBuilder().setDivider(true).setSpacing(1);

    const container = new ContainerBuilder()
      .addTextDisplayComponents(header)
      .addSeparatorComponents(divider)
      .addSectionComponents(detailsSection)
      .addSeparatorComponents(divider)
      .addTextDisplayComponents(beforeBlock)
      .addSeparatorComponents(divider)
      .addTextDisplayComponents(afterBlock);

    await sendModLog(client, "messageLog", { components: [container] });
  }
}
