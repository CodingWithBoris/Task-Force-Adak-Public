/**
 * @file src/commands/lore/lore.add.ts
 * @description Implements the lore add command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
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

type ListField = "factions" | "writers";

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

export default class LoreAddSubcommand extends SubCommand {
    /**
 * @description Initializes LoreAddSubcommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "lore.add" });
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
    const field = interaction.options.getString("field", true) as ListField;
    const value = interaction.options.getString("value", true).trim();

    const record = await LoreTheaterModel.findOne({ forumThreadId: theaterId }).exec();
    if (!record) {
      await interaction.editReply({ content: "Lore theater not found." });
      return;
    }

    const docsService = record.docId ? new GoogleDocsService(client) : null;
    const items = splitList(value);

    try {
      switch (field) {
        case "factions": {
          const existing = new Set(record.factions ?? []);
          for (const item of items) existing.add(item);
          record.factions = [...existing];
          if (docsService && record.docId) {
            await docsService.replaceBetweenMarkers(
              record.docId,
              "{{Factions_Start}}",
              "{{Factions_End}}",
              record.factions,
            );
          }
          break;
        }
        case "writers": {
          const existing = new Set(record.writers ?? []);
          for (const item of items) existing.add(item);
          record.writers = [...existing];
          if (docsService && record.docId) {
            await docsService.replaceBetweenMarkers(
              record.docId,
              "{{Writers_Start}}",
              "{{Writers_End}}",
              record.writers,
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
      logger.error("[lore.add] Failed to update lore theater list", err);
      await interaction.editReply({ content: "Failed to update the lore theater." });
      return;
    }

    await interaction.editReply({ content: "Lore theater updated." });
  }
}
