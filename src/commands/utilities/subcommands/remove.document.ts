/**
 * @file src/commands/utilities/subcommands/remove.document.ts
 * @description Implements the remove document command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { CacheType, ChatInputCommandInteraction, GuildMember } from "discord.js";
import SubCommand from "../../../base/classes/SubCommand";
import CustomClient from "../../../base/classes/CustomClient";
import OfficerDocumentModel, { OfficerDocumentSection } from "../../../base/schemas/OfficerDocument";
import { getOfficerDocSectionLabel } from "../../../utils/officerDocuments";
import logger from "../../../utils/logger";
import IConfig from "../../../base/interfaces/IConfig";

/**
 * @description Handles regex for command processing.
 * @param value - Input value required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * @description Resolves remove role ids for command processing.
 * @param config - Input config required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolveRemoveRoleIds(config: IConfig): string[] {
  const genre = config.RankGenre;
  return [genre?.Commissioned, genre?.Hicom].filter(
    (id): id is string => Boolean(id)
  );
}

/**
 * @description Checks whether any role meets expected conditions for command processing.
 * @param member - Input member required to evaluate the current condition.
 * @param roleIds - Input role ids required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
function hasAnyRole(member: GuildMember, roleIds: string[]): boolean {
  return roleIds.some((roleId) => member.roles.cache.has(roleId));
}

export default class RemoveDocumentSubcommand extends SubCommand {
    /**
 * @description Initializes RemoveDocumentSubcommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "remove.document" });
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
      await interaction.editReply({ content: "Could not verify your roles. Try again." });
      return;
    }

    const allowedRoleIds = resolveRemoveRoleIds(client.config);
    if (!allowedRoleIds.length) {
      await interaction.editReply({
        content: "Commissioned role IDs are not configured. Ask an admin to check config.",
      });
      return;
    }

    if (!hasAnyRole(member, allowedRoleIds)) {
      await interaction.editReply({
        content: "You need a Commissioned+ role to remove documents.",
      });
      return;
    }

    const section = interaction.options.getString("section", true) as OfficerDocumentSection;
    const title = interaction.options.getString("title", true).trim();

    if (!title) {
      await interaction.editReply({ content: "Title cannot be empty." });
      return;
    }

    try {
      const result = await OfficerDocumentModel.findOneAndDelete({
        section,
        title: { $regex: `^${escapeRegex(title)}$`, $options: "i" },
      });

      if (!result) {
        await interaction.editReply({
          content: "No document found with that title in this section.",
        });
        return;
      }
    } catch (err) {
      logger.error("[remove.document] Failed to remove document", err);
      await interaction.editReply({ content: "Failed to remove document. Check logs for details." });
      return;
    }

    const label = getOfficerDocSectionLabel(section);
    await interaction.editReply({
      content: `Document removed from ${label}.`,
    });
  }
}
