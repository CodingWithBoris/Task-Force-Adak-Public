/**
 * @file src/commands/moderations/kick.ts
 * @description Implements the kick command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ApplicationCommandOptionType,
  ChatInputCommandInteraction,
  EmbedBuilder,
  PermissionFlagsBits,
  ContainerBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
  AutocompleteInteraction,
} from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import UserModeration from "../../base/schemas/UserModeration";
import {
  buildProfileEmbed,
  getOrCreateThread,
} from "../../utils/moderationUtils";
import logger from "../../utils/logger";
import { sendModLog } from "../../utils/modLog";
import { isInvestigationMember } from "../../utils/investigationAccess";
import {
  isValidReason,
  normalizeWarningType,
  respondReasonAutocomplete,
} from "../../utils/moderationReasons";

export default class Kick extends Command {
    /**
 * @description Initializes Kick with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "kick",
      description: "Kick a member from the server.",
      category: Category.Moderation,
      options: [
        {
          name: "user",
          description: "The user you want to kick.",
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
            { name: "Officer Duties", value: "officer" },
          ],
        },
        {
          name: "reason",
          description: "Reason for the kick.",
          type: ApplicationCommandOptionType.String,
          required: true,
          autocomplete: true,
        },
        {
          name: "notes",
          description: "Additional notes/proof (optional).",
          type: ApplicationCommandOptionType.String,
          required: false,
        },
      ],
      default_member_permissions: PermissionFlagsBits.KickMembers,
      dm_permission: false,
      cooldown: 3,
    });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
async Execute(interaction: ChatInputCommandInteraction): Promise<void> {
    if (!interaction.guild) {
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
    const notes =
      interaction.options.getString("notes") || "No additional notes provided.";

    if (user.id === interaction.user.id) {
      await interaction.reply({
        content: "You cannot kick yourself.",
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    const guild = interaction.guild;
    const member = await guild.members.fetch(user.id).catch(() => null);
    if (!member) {
      await interaction.editReply({
        content: "That user is not in this server.",
      });
      return;
    }

    if (!member.kickable) {
      await interaction.editReply({
        content: "I do not have permission to kick that member.",
      });
      return;
    }

    try {
      await member.kick(`${interaction.user.tag} | ${reason}`);
    } catch (err) {
      logger.error("[Kick] Failed to kick member", err);
      await interaction.editReply({
        content: "Failed to kick that member. Please check my permissions.",
      });
      return;
    }

    const guildId = guild.id;
    let doc = await UserModeration.findOne({ userId: user.id, guildId });
    if (!doc) {
      doc = new UserModeration({
        userId: user.id,
        guildId,
        notes: "",
        warnings: new Map(),
        punishments: [],
      });
    }

    doc.punishments.push({
      type: "kick",
      reason,
      modId: interaction.user.id,
      date: new Date(),
      duration: notes,
    });
    await doc.save();

    const { thread, profileMessage } = await getOrCreateThread(
      this.client,
      guildId,
      user.id
    );
    if (profileMessage) {
      await profileMessage.edit({ embeds: [buildProfileEmbed(user, doc)] });
    }

    const unix = Math.floor(Date.now() / 1000);
    const embed = new EmbedBuilder()
      .setColor("Red")
      .setTitle("User Kicked")
      .setDescription(
        `**Reason:** ${reason}\n**Notes:** ${notes}\n**By:** ${interaction.user.tag}\nAt: <t:${unix}:F> (<t:${unix}:R>)`
      );
    await thread.send({ embeds: [embed] });

    const modHeader = new TextDisplayBuilder().setContent("# User Kicked");
    const modDetails = new TextDisplayBuilder().setContent(
      [
        `User: ${user.tag} (${user.id})`,
        `By: ${interaction.user.tag} (${interaction.user.id})`,
        `Reason: ${reason}`,
        `Notes: ${notes}`,
        `At: <t:${unix}:F> (<t:${unix}:R>)`,
      ].join("\n")
    );
    const modDivider = new SeparatorBuilder().setDivider(true).setSpacing(1);
    const modContainer = new ContainerBuilder()
      .addTextDisplayComponents(modHeader)
      .addSeparatorComponents(modDivider)
      .addTextDisplayComponents(modDetails);
    await sendModLog(this.client, "moderationLog", { components: [modContainer] });

    try {
      await user.send(
        `You were kicked from **${guild.name}** for: ${reason}.\nNotes: ${notes}`
      );
    } catch {
      logger.warn(`[Kick] Could not DM ${user.tag}.`);
    }

    await interaction.editReply({
      content: `Kicked **${user.tag}** for "${reason}".`,
    });
  }

    /**
 * @description Handles complete for command processing.
 * @param interaction - Input interaction required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
async AutoComplete(interaction: AutocompleteInteraction): Promise<void> {
    const typeRaw = interaction.options.getString("type");
    const type = normalizeWarningType(typeRaw);
    await respondReasonAutocomplete(interaction, type);
  }
}
