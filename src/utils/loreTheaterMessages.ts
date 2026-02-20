/**
 * @file src/utils/loreTheaterMessages.ts
 * @description Provides reusable lore theater messages utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, TextDisplayBuilder } from "discord.js";
import { ILoreTheater } from "../base/schemas/LoreTheater";

export const LORE_THEATER_BUTTON_PREFIX = "lore_theater";

/**
 * @description Formats members for shared utility behavior.
 * @param ids - Input ids required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatMembers(ids: string[]): string {
  if (!ids.length) return "* None";
  return ids.map((id) => `* <@${id}>`).join("\n");
}

/**
 * @description Builds lore theater container for shared utility behavior.
 * @param record - Input record required to build the required output.
 * @param docCount - Input doc count required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildLoreTheaterContainer(
  record: ILoreTheater,
  docCount = 0,
): ContainerBuilder {
  const claimedLine = record.leadId ? `<@${record.leadId}>` : "Unclaimed";
  const lines = [
    "# Lore Theater",
    `**Theater:** ${record.title}`,
    "**Claimed By:**",
    claimedLine,
    record.docUrl ? `**Document:** ${record.docUrl}` : "**Document:** Not linked",
    "**Members:**",
    formatMembers(record.memberIds ?? []),
    `**Documents:** ${docCount}`,
    `**Thread ID:** ${record.forumThreadId}`,
  ];

  const body = new TextDisplayBuilder().setContent(lines.join("\n"));
  return new ContainerBuilder().addTextDisplayComponents(body);
}

/**
 * @description Builds lore theater action row for shared utility behavior.
 * @param threadId - Input thread id required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildLoreTheaterActionRow(threadId: string): ActionRowBuilder<ButtonBuilder> {
  const join = new ButtonBuilder()
    .setCustomId(`${LORE_THEATER_BUTTON_PREFIX}:join:${threadId}`)
    .setLabel("Join Theater")
    .setStyle(ButtonStyle.Secondary);
  const leave = new ButtonBuilder()
    .setCustomId(`${LORE_THEATER_BUTTON_PREFIX}:leave:${threadId}`)
    .setLabel("Leave Theater")
    .setStyle(ButtonStyle.Secondary);
  const claim = new ButtonBuilder()
    .setCustomId(`${LORE_THEATER_BUTTON_PREFIX}:claim:${threadId}`)
    .setLabel("Claim Theater")
    .setStyle(ButtonStyle.Primary);
  const docs = new ButtonBuilder()
    .setCustomId(`${LORE_THEATER_BUTTON_PREFIX}:docs:${threadId}`)
    .setLabel("Show Other Documents")
    .setStyle(ButtonStyle.Success);

  return new ActionRowBuilder<ButtonBuilder>().addComponents(join, leave, claim, docs);
}
