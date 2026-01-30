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

type ListField = "current_factions" | "guild_ids" | "allegations";

function splitList(value: string): string[] {
  return value
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export default class CaseAddSubcommand extends SubCommand {
  constructor(client: CustomClient) {
    super(client, { name: "case.add" });
  }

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
    const field = interaction.options.getString("field", true) as ListField;
    const value = interaction.options.getString("value", true).trim();

    const record = await InvestigationCaseModel.findById(caseId).exec();
    if (!record) {
      await interaction.editReply({ content: "Case not found." });
      return;
    }

    const docsService = record.docId ? new GoogleDocsService(client) : null;
    const items = splitList(value);

    try {
      switch (field) {
        case "current_factions": {
          const existing = new Set(record.currentFactions ?? []);
          for (const item of items) existing.add(item);
          record.currentFactions = [...existing];
          if (docsService && record.docId) {
            await docsService.replaceBetweenMarkers(
              record.docId,
              "{{Factions_Start}}",
              "{{Factions_End}}",
              record.currentFactions,
            );
          }
          break;
        }
        case "guild_ids": {
          const existing = new Set(record.guildIds ?? []);
          for (const item of items) existing.add(item);
          record.guildIds = [...existing];
          if (docsService && record.docId) {
            await docsService.replaceBetweenMarkers(
              record.docId,
              "{{GuildId_Start}}",
              "{{GuildId_End}}",
              record.guildIds,
            );
          }
          break;
        }
        case "allegations": {
          const existing = new Set(record.allegations ?? []);
          for (const item of items) existing.add(item);
          record.allegations = [...existing];
          if (docsService && record.docId) {
            await docsService.replaceBetweenMarkers(
              record.docId,
              "{{Allegations_Start}}",
              "{{Allegations_End}}",
              record.allegations,
            );
          }
          break;
        }
        default:
          await interaction.editReply({ content: "Unknown list field." });
          return;
      }

      await record.save();
    } catch (err) {
      logger.error("[case.add] Failed to update case list", err);
      await interaction.editReply({ content: "Failed to update the case." });
      return;
    }

    await interaction.editReply({ content: "Case updated." });
  }
}
