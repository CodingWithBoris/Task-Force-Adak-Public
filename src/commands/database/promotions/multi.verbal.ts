/**
 * @file src/commands/database/promotions/multi.verbal.ts
 * @description Implements the multi verbal command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { ChatInputCommandInteraction } from "discord.js";
import SubCommand from "../../../base/classes/SubCommand";
import CustomClient from "../../../base/classes/CustomClient";
import logger from "../../../utils/logger";
import { isInvestigationMember } from "../../../utils/investigationAccess";
import {
  isValidReason,
  normalizeWarningType,
} from "../../../utils/moderationReasons";

/**
 * @description Handles user ids for command processing.
 * @param raw - Input raw required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function extractUserIds(raw: string): string[] {
  const ids = new Set<string>();
  const mentionRegex = /<@!?(\d+)>/g;
  let match: RegExpExecArray | null;
  while ((match = mentionRegex.exec(raw)) !== null) {
    ids.add(match[1]);
  }
  const idRegex = /\b\d{17,20}\b/g;
  while ((match = idRegex.exec(raw)) !== null) {
    ids.add(match[0]);
  }
  return [...ids];
}

export default class MultiVerbal extends SubCommand {
    /**
 * @description Initializes MultiVerbal with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "multi.verbal" });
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

    const rawUsers = interaction.options.getString("users", true);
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
    const userIds = extractUserIds(rawUsers);

    if (!userIds.length) {
      await interaction.reply({
        content: "No valid user IDs or mentions provided.",
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    const unixTimestamp = Math.floor(Date.now() / 1000);
    const logChannelIds = this.client.config.Moderation.Channels?.punishmentLogs;

    const targets = await Promise.all(
      userIds.map(async (id) => {
        try {
          const user = await this.client.users.fetch(id);
          return `${user.tag} (${user.id})`;
        } catch {
          return `Unknown (${id})`;
        }
      }),
    );

    const plainLog = [
      "# Verbal Warning (Multi)",
      `Users: ${targets.join(", ")}`,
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
          logger.error(`[MULTI VERBAL] Failed to log to ${channelId}`, err);
        }
      }
    }

    await interaction.editReply({
      content: `Verbal warning logged for ${userIds.length} user(s).`,
    });
  }
}
