/**
 * @file src/commands/moderations/ban.ts
 * @description Implements the ban command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ApplicationCommandOptionType,
  ChatInputCommandInteraction,
  EmbedBuilder,
  PermissionFlagsBits,
  MessageFlags,
  TextChannel,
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

export default class Ban extends Command {
    /**
 * @description Initializes Ban with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "ban",
      description: "Ban a member from the server.",
      category: Category.Moderation,
      options: [
        {
          name: "user",
          description: "The user you want to ban.",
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
          description: "Reason for the ban.",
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
      default_member_permissions: PermissionFlagsBits.BanMembers,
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
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const invoker = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
    if (!invoker || !isInvestigationMember(invoker, this.client.config)) {
      await interaction.reply({
        content: "Only the Department of Investigation can use this command.",
        flags: MessageFlags.Ephemeral,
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
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const notes =
      interaction.options.getString("notes") || "No additional notes provided.";

    if (user.id === interaction.user.id) {
      await interaction.reply({
        content: "You cannot ban yourself.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const guild = interaction.guild;
    const member = await guild.members.fetch(user.id).catch(() => null);

    if (member && !member.bannable) {
      await interaction.editReply({
        content: "I do not have permission to ban that member.",
      });
      return;
    }

    try {
      await guild.members.ban(user.id, {
        deleteMessageSeconds: 0,
        reason: `${interaction.user.tag} | ${reason} | ${notes}`,
      });
    } catch (err) {
      logger.error("[Ban] Failed to ban member", err);
      await interaction.editReply({
        content: "Failed to ban that member. Please check my permissions.",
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
      type: "ban",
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
      .setColor("DarkRed")
      .setTitle("User Banned")
      .setDescription(
        `**Reason:** ${reason}\n**Notes:** ${notes}\n**By:** ${interaction.user.tag}\nAt: <t:${unix}:F> (<t:${unix}:R>)`
      );
    await thread.send({ embeds: [embed] });

    const modHeader = new TextDisplayBuilder().setContent("# User Banned");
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

    const warningEntries = Array.from(doc.warnings.entries());
    const warningsFormatted =
      warningEntries.length > 0
        ? warningEntries
            .map(([rule, info]) => {
              const dates = info.dates
                .map((d) => `<t:${Math.floor(d.getTime() / 1000)}:R>`)
                .join(", ");
              return `**${rule}** — ${info.count}x\nMods: ${info.mods
                .map((id) => `<@${id}>`)
                .join(", ")}\nDates: ${dates}`;
            })
            .join("\n\n")
        : "None";

    const punishmentsFormatted =
      doc.punishments.length > 0
        ? doc.punishments
            .map(
              (p) =>
                `**${p.type.toUpperCase()}** — ${p.reason}\nDuration: ${
                  p.duration || "Permanent"
                }\nBy: <@${p.modId}> on <t:${Math.floor(
                  p.date.getTime() / 1000
                )}:F>`
            )
            .join("\n\n")
        : "None";

    const notesFormatted = doc.notes?.trim() || "No notes available.";

    const blacklistChannelId =
      this.client.config.Moderation.Channels.blacklistLogs;
    if (blacklistChannelId) {
      try {
        const blacklistChannel = (await guild.channels.fetch(
          blacklistChannelId
        )) as TextChannel | null;
        if (blacklistChannel?.isTextBased()) {
          const blacklistEmbed = new EmbedBuilder()
            .setColor("DarkRed")
            .setTitle("🧾 User Infraction Report")
            .setDescription(`${user.tag} (${user.id})`)
            .addFields(
              { name: "⚠️ Warnings", value: warningsFormatted },
              { name: "⛔ Punishments", value: punishmentsFormatted },
              { name: "📝 Notes", value: notesFormatted }
            )
            .setThumbnail(user.displayAvatarURL());
          await blacklistChannel.send({ embeds: [blacklistEmbed] });
        }
      } catch (logErr) {
        logger.error("[Ban] Failed to post to blacklist logs", logErr);
      }
    }

    try {
      await user.send(
        `You were banned from **${guild.name}** for: ${reason}.\nNotes: ${notes}`
      );
    } catch {
      logger.warn(`[Ban] Could not DM ${user.tag}.`);
    }

    await interaction.editReply({
      content: `Banned **${user.tag}** for "${reason}".`,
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
