import {
  ApplicationCommandOptionType,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  AutocompleteInteraction,
} from "discord.js";
import Command from "../../base/classes/Command";
import Category from "../../base/enums/Category";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";
import { isInvestigationMember } from "../../utils/investigationAccess";
import {
  isValidReason,
  normalizeWarningType,
  respondReasonAutocomplete,
} from "../../utils/moderationReasons";

export default class Verbal extends Command {
  constructor(client: CustomClient) {
    super(client, {
      name: "verbal",
      description: "Issue a verbal warning (logs only).",
      category: Category.Moderation,
      options: [
        {
          name: "user",
          description: "The user to warn.",
          type: ApplicationCommandOptionType.User,
          required: true,
        },
        {
          name: "type",
          description: "Warning category",
          type: ApplicationCommandOptionType.String,
          required: true,
          choices: [
            { name: "Server Rules", value: "server" },
            { name: "Event Rules", value: "event" },
          ],
        },
        {
          name: "reason",
          description: "Reason for the verbal warning.",
          type: ApplicationCommandOptionType.String,
          required: true,
          autocomplete: true,
        },
        {
          name: "details",
          description: "Details or proof (optional).",
          type: ApplicationCommandOptionType.String,
          required: false,
        },
      ],
      default_member_permissions: PermissionFlagsBits.ModerateMembers,
      dm_permission: false,
      cooldown: 3,
    });
  }

  async Execute(interaction: ChatInputCommandInteraction): Promise<void> {
    if (!interaction.inGuild() || !interaction.guild) {
      await interaction.reply({
        content: "This command can only be used in a server.",
        ephemeral: true,
      });
      return;
    }

    const invoker = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
    if (!invoker || !isInvestigationMember(invoker, this.client.config)) {
      await interaction.reply({
        content: "Only the Department of Investigation can use this command.",
        ephemeral: true,
      });
      return;
    }

    const user = interaction.options.getUser("user", true);
    const typeRaw = interaction.options.getString("type", true);
    const type = normalizeWarningType(typeRaw);
    const reason = interaction.options.getString("reason", true);
    if (!isValidReason(this.client.config, type, reason)) {
      await interaction.reply({
        content: `Invalid reason for ${type} warnings.`,
        ephemeral: true,
      });
      return;
    }
    const details = interaction.options.getString("details") || "N/A";

    if (user.id === interaction.user.id) {
      await interaction.reply({
        content: "You cannot warn yourself.",
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    const unixTimestamp = Math.floor(Date.now() / 1000);
    const logChannelIds = this.client.config.Moderation.Channels?.punishmentLogs;
    const plainLog = [
      "# Verbal Warning",
      `User: ${user.tag} (${user.id})`,
      `By: ${interaction.user.tag} (${interaction.user.id})`,
      `Reason: ${reason}`,
      `Details: ${details}`,
      `At: <t:${unixTimestamp}:F>`,
    ].join("\n");

    if (logChannelIds) {
      const ids = Array.isArray(logChannelIds) ? logChannelIds : [logChannelIds];
      for (const channelId of ids) {
        try {
          const ch = await interaction.guild?.channels.fetch(channelId);
          if (ch?.isTextBased()) await ch.send({ content: plainLog });
        } catch (err) {
          logger.error(`[VERBAL] Failed to log to ${channelId}`, err);
        }
      }
    }

    await interaction.editReply({
      content: `Verbal warning logged for ${user.tag}.`,
    });
  }

  async AutoComplete(interaction: AutocompleteInteraction): Promise<void> {
    const typeRaw = interaction.options.getString("type");
    const type = normalizeWarningType(typeRaw);
    await respondReasonAutocomplete(interaction, type);
  }
}
