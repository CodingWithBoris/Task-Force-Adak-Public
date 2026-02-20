/**
 * @file src/commands/rge/rge.request.ts
 * @description Implements the rge request command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  CacheType,
  ChatInputCommandInteraction,
  GuildMember,
  MessageFlagsBitField,
} from "discord.js";
import SubCommand from "../../base/classes/SubCommand";
import CustomClient from "../../base/classes/CustomClient";
import RgeRequestModel from "../../base/schemas/RgeRequest";
import {
  buildRgeRequestActionRow,
  buildRgeRequestContainer,
  getRgeRequestChannelId,
  getRgeRequestRoleIds,
} from "../../utils/rgeRequests";
import logger from "../../utils/logger";

export default class RgeRequestSubcommand extends SubCommand {
    /**
 * @description Initializes RgeRequestSubcommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "rge.request" });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
public async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    if (!interaction.inGuild() || !interaction.guild) {
      await interaction.reply({
        content: "This command can only be used in a server.",
        flags: MessageFlagsBitField.Flags.Ephemeral,
      });
      return;
    }

    await interaction.deferReply({ flags: MessageFlagsBitField.Flags.Ephemeral });

    const client = this.client as CustomClient;
    let member: GuildMember;
    try {
      member = await interaction.guild.members.fetch(interaction.user.id);
    } catch {
      await interaction.editReply({ content: "Unable to verify your roles." });
      return;
    }

    const allowedRoleIds = getRgeRequestRoleIds(client.config);
    if (!allowedRoleIds.length || !member.roles.cache.some((role) => allowedRoleIds.includes(role.id))) {
      await interaction.editReply({
        content: "You are not allowed to request RGE builds.",
      });
      return;
    }

    const title = interaction.options.getString("title", true).trim();
    const description = interaction.options.getString("description", true).trim();
    const needs = interaction.options.getString("needs", true).trim();
    const wants = interaction.options.getString("wants", true).trim();

    const requestChannelId = getRgeRequestChannelId(client.config);
    if (!requestChannelId) {
      await interaction.editReply({
        content: "RGE request channel is not configured.",
      });
      return;
    }

    const channel = await interaction.guild.channels.fetch(requestChannelId).catch(() => null);
    if (!channel || !channel.isTextBased()) {
      await interaction.editReply({
        content: "RGE request channel is missing or not text-based.",
      });
      return;
    }

    const requestId = `${Date.now()}-${interaction.user.id}`;

    const payload = await RgeRequestModel.create({
      requestId,
      requesterId: interaction.user.id,
      requesterTag: interaction.user.tag,
      requesterDisplayName: member.displayName,
      title,
      description,
      needs,
      wants,
      status: "pending",
      channelId: requestChannelId,
      messageId: "pending",
    });

    const container = buildRgeRequestContainer(payload, client.config);
    const actionRow = buildRgeRequestActionRow(payload.status, payload.requestId);
    const components = actionRow ? [container, actionRow] : [container];

    try {
      const message = await (channel as any).send({
        components,
        flags: MessageFlagsBitField.Flags.IsComponentsV2,
      });
      payload.messageId = message.id;
      await payload.save();
    } catch (err) {
      logger.error("[rge.request] Failed to send request message", err);
      await payload.deleteOne().catch(() => null);
      await interaction.editReply({
        content: "Failed to create the RGE request. Please try again later.",
      });
      return;
    }

    await interaction.editReply({
      content: "RGE request submitted.",
    });
  }
}
