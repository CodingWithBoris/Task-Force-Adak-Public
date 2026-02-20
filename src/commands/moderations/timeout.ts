/**
 * @file src/commands/moderations/timeout.ts
 * @description Implements the timeout command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ApplicationCommandOptionType,
  ChatInputCommandInteraction,
  EmbedBuilder,
  PermissionFlagsBits,
  MessageFlags,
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
  parseDuration,
} from "../../utils/moderationUtils";
import logger from "../../utils/logger";
import { sendModLog } from "../../utils/modLog";
import { isInvestigationMember } from "../../utils/investigationAccess";
import {
  isValidReason,
  normalizeWarningType,
  respondReasonAutocomplete,
} from "../../utils/moderationReasons";

export default class Timeout extends Command {
    /**
 * @description Initializes Timeout with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "timeout",
      description: "Times out a user for a specific duration.",
      category: Category.Moderation,
      options: [
        {
          name: "user",
          description: "The user to timeout.",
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
          description: "The reason for why you are timeouting the user.",
          type: ApplicationCommandOptionType.String,
          required: true,
          autocomplete: true,
        },
        {
          name: "duration",
          description: "The duration of the timeout (e.g., 10m, 1h, 1d).",
          type: ApplicationCommandOptionType.String,
          required: true,
        },
        {
          name: "notes",
          description: "Any further proof/notes you wish to add.",
          type: ApplicationCommandOptionType.String,
          required: false,
        },
      ],
      default_member_permissions: PermissionFlagsBits.ModerateMembers,
      dm_permission: false,
      cooldown: 0,
    });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
async Execute(interaction: ChatInputCommandInteraction): Promise<void> {
    if (!interaction.inGuild() || !interaction.guild) {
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
    const durationStr = interaction.options.getString("duration", true);
    const notes = interaction.options.getString("notes") ?? "None";
    const durationMs = parseDuration(durationStr);

    if (user.id === interaction.user.id) {
      await interaction.reply({
        content: "You cannot timeout yourself.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    if (durationMs === null || durationMs <= 0) {
      await interaction.reply({
        content: "Invalid duration format. Try values like 10m, 1h, 1d, 1w.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    // Discord timeouts are capped at 28 days
    const maxTimeoutMs = 28 * 24 * 60 * 60 * 1000;
    if (durationMs > maxTimeoutMs) {
      await interaction.reply({
        content: "Duration is too long. Maximum timeout is 28 days.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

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

    // New, simpler active timeout check
    const activeTimeout = doc.punishments.find((p) => p.type === "timeout");
    if (activeTimeout) {
      await interaction.reply({
        content: "User already has an active timeout recorded.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const member = await interaction.guild?.members.fetch(user.id).catch(() => null);
    if (!member) {
      await interaction.reply({
        content: "Could not find that member in this server.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    try {
      await member.timeout(durationMs, reason);
    } catch (err) {
      logger.error("[Timeout] Failed to apply timeout", err);
      await interaction.reply({
        content: "Failed to apply the timeout. Please check my permissions and hierarchy.",
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    // Make sure warnings map exists before mutating
    doc.warnings = doc.warnings ?? new Map();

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

    // Record this timeout in Mongo
    doc.punishments.push({
      type: "timeout",
      reason,
      modId: interaction.user.id,
      date: now,
      duration: durationStr,
    });

    await doc.save();

    // Update moderation thread and profile
    const { thread, profileMessage } = await getOrCreateThread(
      this.client,
      guildId,
      user.id
    );
    if (profileMessage)
      await profileMessage.edit({ embeds: [buildProfileEmbed(user, doc)] });

    const unixTimestamp = Math.floor(now.getTime() / 1000);
    const embed = new EmbedBuilder()
      .setColor("Orange")
      .setTitle("User Timed Out")
      .setDescription(
        `**Reason:** ${reason}\n**Duration:** ${durationStr}\n**By:** ${interaction.user.tag}\nAt: <t:${unixTimestamp}:F> (<t:${unixTimestamp}:R>)`
      );

    await thread.send({ embeds: [embed] });

    const modHeader = new TextDisplayBuilder().setContent("# User Timed Out");
    const modDetails = new TextDisplayBuilder().setContent(
      [
        `User: ${user.tag} (${user.id})`,
        `By: ${interaction.user.tag} (${interaction.user.id})`,
        `Reason: ${reason}`,
        `Duration: ${durationStr}`,
        `Notes: ${notes}`,
        `At: <t:${unixTimestamp}:F> (<t:${unixTimestamp}:R>)`,
      ].join("\n")
    );
    const modDivider = new SeparatorBuilder().setDivider(true).setSpacing(1);
    const modContainer = new ContainerBuilder()
      .addTextDisplayComponents(modHeader)
      .addSeparatorComponents(modDivider)
      .addTextDisplayComponents(modDetails);
    await sendModLog(this.client, "moderationLog", { components: [modContainer] });

    // Log the timeout to punishment log channels
    const logChannelIds =
      this.client.config.Moderation.Channels?.punishmentLogs;
    const plainLog = `# User Timed Out
User: ${user.tag} (${user.id})
By: ${interaction.user.tag} (${interaction.user.id})
Reason: ${reason}
Duration: ${durationStr}
At: <t:${unixTimestamp}:F> (<t:${unixTimestamp}:R>)`;

    if (logChannelIds) {
      const ids = Array.isArray(logChannelIds)
        ? logChannelIds
        : [logChannelIds];

      for (const channelId of ids) {
        try {
          const ch = await interaction.guild?.channels.fetch(channelId);
          if (ch?.isTextBased()) await (ch as any).send({ content: plainLog });
        } catch (e) {
          logger.error(`[WARN LOG] Failed to log timeout to ${channelId}`, e);
        }
      }
    }

    // Attempt to DM the user
    try {
      await user.send(
        `You were timed out in **${interaction.guild?.name}** for ${durationStr} for: ${reason}.`
      );
    } catch {
      logger.info(`[Timeout] Could not DM ${user.tag}.`);
    }

    await interaction.reply({
      content: `Successfully timed out ${user.tag} for ${durationStr}.`,
      flags: MessageFlags.Ephemeral,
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
