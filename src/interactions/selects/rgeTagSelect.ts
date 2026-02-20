/**
 * @file src/interactions/selects/rgeTagSelect.ts
 * @description Defines interaction handling for rge tag select, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { MessageFlagsBitField, StringSelectMenuInteraction } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import RgeRequestModel from "../../base/schemas/RgeRequest";
import { getRgeDecisionRoleIds, getRgeForumTagIds } from "../../utils/rgeRequests";
import logger from "../../utils/logger";

/**
 * @description Handles rge tag select for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleRgeTagSelect(
  client: CustomClient,
  interaction: StringSelectMenuInteraction,
): Promise<void> {
  if (!interaction.inGuild() || !interaction.guild) {
    await interaction.reply({
      content: "This action must be used in a server.",
      flags: MessageFlagsBitField.Flags.Ephemeral,
    });
    return;
  }

  const parts = interaction.customId.split(":");
  if (parts.length < 2) {
    await interaction.reply({
      content: "Invalid tag selection.",
      flags: MessageFlagsBitField.Flags.Ephemeral,
    });
    return;
  }

  const requestId = parts[1];
  const request = await RgeRequestModel.findOne({ requestId }).exec();
  if (!request) {
    await interaction.reply({
      content: "Request not found.",
      flags: MessageFlagsBitField.Flags.Ephemeral,
    });
    return;
  }

  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  if (!member) {
    await interaction.reply({
      content: "Unable to verify your roles.",
      flags: MessageFlagsBitField.Flags.Ephemeral,
    });
    return;
  }

  const decisionRoleIds = getRgeDecisionRoleIds(client.config);
  const hasDecisionRole = decisionRoleIds.some((roleId) => member.roles.cache.has(roleId));
  if (!hasDecisionRole && request.acceptedById !== interaction.user.id) {
    await interaction.reply({
      content: "You do not have permission to edit tags for this project.",
      flags: MessageFlagsBitField.Flags.Ephemeral,
    });
    return;
  }

  if (!request.forumThreadId) {
    await interaction.reply({
      content: "Forum post not found for this request.",
      flags: MessageFlagsBitField.Flags.Ephemeral,
    });
    return;
  }

  const tagIds = getRgeForumTagIds(client.config);
  const allowedTagIds = new Set(Object.values(tagIds).filter(Boolean));
  const selected = interaction.values.filter((value) => allowedTagIds.has(value));
  if (!selected.length) {
    await interaction.reply({
      content: "No valid tags selected.",
      flags: MessageFlagsBitField.Flags.Ephemeral,
    });
    return;
  }

  try {
    const channel = await interaction.guild.channels.fetch(request.forumThreadId);
    if (!channel || !channel.isThread()) {
      await interaction.reply({
        content: "Forum thread is missing or invalid.",
        flags: MessageFlagsBitField.Flags.Ephemeral,
      });
      return;
    }

    await channel.setAppliedTags(selected);
    await interaction.reply({
      content: "Tags updated.",
      flags: MessageFlagsBitField.Flags.Ephemeral,
    });
    if (interaction.message?.deletable) {
      await interaction.message.delete().catch(() => null);
    }
  } catch (err) {
    logger.error("[RGE] Failed to update forum tags", err);
    await interaction.reply({
      content: "Failed to update tags.",
      flags: MessageFlagsBitField.Flags.Ephemeral,
    });
  }
}
