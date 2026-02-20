/**
 * @file src/commands/lore/lore.update.ts
 * @description Implements the lore update command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  CacheType,
  ChatInputCommandInteraction,
  GuildMember,
} from "discord.js";
import SubCommand from "../../base/classes/SubCommand";
import CustomClient from "../../base/classes/CustomClient";
import LoreTheaterModel from "../../base/schemas/LoreTheater";
import GoogleDocsService from "../../base/services/GoogleDocsService";
import { getLoreOpsRoleIds } from "../../utils/loreOps";
import logger from "../../utils/logger";

type UpdateField =
  | "discord_nickname"
  | "discord_username"
  | "theater_name"
  | "lore_version"
  | "lore_date"
  | "approval_label"
  | "security_label"
  | "status_label";

export default class LoreUpdateSubcommand extends SubCommand {
    /**
 * @description Initializes LoreUpdateSubcommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "lore.update" });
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
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    const client = this.client as CustomClient;
    let member: GuildMember;
    try {
      member = await interaction.guild.members.fetch(interaction.user.id);
    } catch {
      await interaction.editReply({ content: "Unable to verify your roles." });
      return;
    }

    const managerRoles = getLoreOpsRoleIds(client.config);
    if (!managerRoles.length || !member.roles.cache.some((role) => managerRoles.includes(role.id))) {
      await interaction.editReply({ content: "You do not have permission to update lore theaters." });
      return;
    }

    const theaterId = interaction.options.getString("theater_id", true).trim();
    const field = interaction.options.getString("field", true) as UpdateField;
    const value = interaction.options.getString("value", true).trim();

    const record = await LoreTheaterModel.findOne({ forumThreadId: theaterId }).exec();
    if (!record) {
      await interaction.editReply({ content: "Lore theater not found." });
      return;
    }

    const docsService = record.docId ? new GoogleDocsService(client) : null;

    try {
      switch (field) {
        case "discord_nickname":
          record.discordNickname = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{Discord Nickname}}": value,
            });
          }
          break;
        case "discord_username":
          record.discordUsername = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{Discord Username}}": value,
            });
          }
          break;
        case "theater_name":
          record.title = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{Theater}": value,
              "{{THEATER_NAME}}": value,
            });
          }
          break;
        case "lore_version":
          record.loreVersion = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{LORE_VERSION}}": value,
            });
          }
          break;
        case "lore_date":
          record.loreDate = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{DATE}}": value,
            });
          }
          break;
        case "approval_label":
          record.approvalLabel = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{CASE_APPROVAL}}": value,
              "{{CASE_APPROVAL}}}": value,
            });
          }
          break;
        case "security_label":
          record.securityLabel = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{CASE_SECURITY}}": value,
            });
          }
          break;
        case "status_label":
          record.statusLabel = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{CASE_STATUS}}": value,
            });
          }
          break;
        default:
          await interaction.editReply({ content: "Unknown field." });
          return;
      }

      await record.save();
    } catch (err) {
      logger.error("[lore.update] Failed to update lore theater", err);
      await interaction.editReply({ content: "Failed to update the lore theater." });
      return;
    }

    await interaction.editReply({ content: "Lore theater updated." });
  }
}
