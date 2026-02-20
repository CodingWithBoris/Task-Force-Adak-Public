/**
 * @file src/commands/moderations/warn.ts
 * @description Implements the warn command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ApplicationCommandOptionType,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  EmbedBuilder,
  ContainerBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
  AutocompleteInteraction,
} from "discord.js";
import Command from "../../base/classes/Command";
import Category from "../../base/enums/Category";
import CustomClient from "../../base/classes/CustomClient";
import UserModeration from "../../base/schemas/UserModeration";
import {
  buildProfileEmbed,
  getOrCreateThread,
} from "../../utils/moderationUtils";
import logger from "../../utils/logger";
import { sendModLog } from "../../utils/modLog";
import { isInvestigationMember } from "../../utils/investigationAccess";
import {
  getWarningReasons,
  isValidReason,
  normalizeWarningType,
  respondReasonAutocomplete,
} from "../../utils/moderationReasons";

export default class Warn extends Command {
    /**
 * @description Initializes Warn with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "warn",
      description: "Warn a user for a specific reason.",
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
            { name: "Officer Duties", value: "officer" },
          ],
        },
        {
          name: "reason",
          description: "The reason for the warning (predefined options).",
          type: ApplicationCommandOptionType.String,
          required: true,
          autocomplete: true,
        },
        {
          name: "proof",
          description: "Proof or additional details for the warning.",
          type: ApplicationCommandOptionType.String,
          required: true,
        },
      ],
      default_member_permissions: PermissionFlagsBits.ModerateMembers,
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
    if (!interaction.inGuild() || !interaction.guild) {
      await interaction.reply({ content: "This command can only be used in a server.", ephemeral: true });
      return;
    }

    const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
    if (!member || !isInvestigationMember(member, this.client.config)) {
      await interaction.reply({ content: "Only the Department of Investigation can use this command.", ephemeral: true });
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
    const proof = interaction.options.getString("proof", true);

    // Prevent self-warning
    if (user.id === interaction.user.id) {
      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setColor("Red")
            .setDescription("❌ You cannot warn yourself."),
        ],
        ephemeral: true,
      });
    }

    // Defer reply early to avoid "Unknown interaction" error
    await interaction.deferReply({ ephemeral: true });

    const guildId = interaction.guildId!;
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

    const now = new Date();
    const existingWarning = doc.warnings.get(reason);

    if (!existingWarning) {
      doc.warnings.set(reason, {
        count: 1,
        dates: [now],
        mods: [interaction.user.id],
      });
    } else {
      existingWarning.count++;
      existingWarning.dates.push(now);
      existingWarning.mods.push(interaction.user.id);
      doc.warnings.set(reason, existingWarning);
    }

    await doc.save();

    // Update profile embed if exists
    const { thread, profileMessage } = await getOrCreateThread(
      this.client,
      guildId,
      user.id
    );

    if (profileMessage) {
      await profileMessage.edit({ embeds: [buildProfileEmbed(user, doc)] });
    }

    // Create warning embed
    const unixTimestamp = Math.floor(now.getTime() / 1000);
    const embed = new EmbedBuilder()
      .setColor("Yellow")
      .setTitle("⚠️ Warning Added")
      .setDescription(
        `**Reason:** ${reason}\n**Proof:** ${proof}\n**By:** ${interaction.user.tag}\nAt: <t:${unixTimestamp}:F> (<t:${unixTimestamp}:R>)`
      );

    await thread.send({ embeds: [embed] });

    const modHeader = new TextDisplayBuilder().setContent("# Warning Issued");
    const modDetails = new TextDisplayBuilder().setContent(
      [
        `User: ${user.tag} (${user.id})`,
        `By: ${interaction.user.tag} (${interaction.user.id})`,
        `Reason: ${reason}`,
        `Proof: ${proof}`,
        `At: <t:${unixTimestamp}:F>`,
      ].join("\n")
    );
    const modDivider = new SeparatorBuilder().setDivider(true).setSpacing(1);
    const modContainer = new ContainerBuilder()
      .addTextDisplayComponents(modHeader)
      .addSeparatorComponents(modDivider)
      .addTextDisplayComponents(modDetails);
    await sendModLog(this.client, "moderationLog", { components: [modContainer] });

    // Log to moderation channels
    const logChannelIds =
      this.client.config.Moderation.Channels?.punishmentLogs;
    const plainLog = `# ⚠️ **Warning Issued**
User: ${user.tag} (${user.id})
By: ${interaction.user.tag}
Reason: **${reason}**
Proof: ${proof}
At: <t:${unixTimestamp}:F>`;

    if (logChannelIds) {
      const ids = Array.isArray(logChannelIds)
        ? logChannelIds
        : [logChannelIds];

      for (const channelId of ids) {
        try {
          const ch = await interaction.guild?.channels.fetch(channelId);
          if (ch?.isTextBased()) await ch.send({ content: plainLog });
        } catch (err) {
          logger.error(
            `[WARN LOG] Failed to log warning to ${channelId}`,
            err
          );
        }
      }
    }

    // DM the warned user (ignore if fails)
    try {
      await user.send(
        `⚠️ You were warned in **${interaction.guild?.name}** for: ${reason}.\nProof: ${proof}`
      );
    } catch {
      // ignore DM fail
    }

    // Final reply (edit the deferred message)
    await interaction.editReply({
      content: `✅ Warned **${user.tag}** for "${reason}".\nProof: ${proof}`,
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
