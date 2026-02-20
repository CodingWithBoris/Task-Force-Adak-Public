/**
 * @file src/commands/case/case.update.ts
 * @description Implements the case update command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  CacheType,
  ChatInputCommandInteraction,
  GuildMember,
} from "discord.js";
import SubCommand from "../../base/classes/SubCommand";
import CustomClient from "../../base/classes/CustomClient";
import InvestigationCaseModel from "../../base/schemas/InvestigationCase";
import GoogleDocsService from "../../base/services/GoogleDocsService";
import { getCaseManagerRoleIds } from "../../utils/caseConfig";
import logger from "../../utils/logger";

type UpdateField =
  | "discord_nickname"
  | "discord_username"
  | "current_factions"
  | "guild_ids"
  | "roblox_username"
  | "roblox_id"
  | "age"
  | "allegations"
  | "case_version"
  | "case_open_date"
  | "case_approval"
  | "case_security"
  | "case_status"
  | "faction_name"
  | "owner_discord_id"
  | "owner_roblox_id"
  | "guild_id";

/**
 * @description Handles list for command processing.
 * @param value - Input value required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function splitList(value: string): string[] {
  return value
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export default class CaseUpdateSubcommand extends SubCommand {
    /**
 * @description Initializes CaseUpdateSubcommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "case.update" });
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

    const managerRoles = getCaseManagerRoleIds(client.config);
    if (!managerRoles.length || !member.roles.cache.some((role) => managerRoles.includes(role.id))) {
      await interaction.editReply({ content: "You do not have permission to update cases." });
      return;
    }

    const caseId = interaction.options.getString("case_id", true).trim();
    const field = interaction.options.getString("field", true) as UpdateField;
    const value = interaction.options.getString("value", true).trim();

    const record = await InvestigationCaseModel.findById(caseId).exec();
    if (!record) {
      await interaction.editReply({ content: "Case not found." });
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
        case "current_factions":
        case "guild_ids": {
          await interaction.editReply({
            content: "Use /case add or /case remove for list fields.",
          });
          return;
        }
        case "roblox_username":
          record.robloxUsername = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{Roblox_Username}}": value,
            });
          }
          break;
        case "roblox_id":
          record.robloxId = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{Roblox_ID}}": value,
            });
          }
          break;
        case "age":
          record.age = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{Age}}": value,
            });
          }
          break;
        case "allegations": {
          await interaction.editReply({
            content: "Use /case add or /case remove for list fields.",
          });
          return;
        }
        case "case_version":
          record.caseVersion = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{CASE_VERSION}}": value,
            });
          }
          break;
        case "case_open_date":
          record.caseOpenDate = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{DATE}}": value,
            });
          }
          break;
        case "case_approval":
          record.caseApproval = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{CASE_APPROVAL}}": value,
              "{{CASE_APPROVAL}}}": value,
            });
          }
          break;
        case "case_security":
          record.caseSecurity = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{CASE_SECURITY}}": value,
            });
          }
          break;
        case "case_status":
          record.caseStatusLabel = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{CASE_STATUS}}": value,
            });
          }
          break;
        case "faction_name":
          record.factionName = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{Faction_Name}}": value,
            });
          }
          break;
        case "owner_discord_id":
          record.ownerDiscordId = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{Owner_Discord_ID}}": value,
              "{{Server_OwnerID}}": value,
            });
          }
          break;
        case "owner_roblox_id":
          record.ownerRobloxId = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{Owner_Roblox_ID}}": value,
              "{{Server_Owner_RblxID}}": value,
            });
          }
          break;
        case "guild_id":
          record.guildId = value;
          if (docsService && record.docId) {
            await docsService.replacePlaceholders(record.docId, {
              "{{Guild_ID}}": value,
              "{{Discord_Server_ID}}": value,
            });
          }
          break;
        default:
          await interaction.editReply({ content: "Unknown field." });
          return;
      }

      await record.save();
    } catch (err) {
      logger.error("[case.update] Failed to update case", err);
      await interaction.editReply({ content: "Failed to update the case." });
      return;
    }

    await interaction.editReply({ content: "Case updated." });
  }
}
