/**
 * @file src/commands/utilities/subcommands/add.document.ts
 * @description Implements the add document command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { CacheType, ChatInputCommandInteraction, GuildMember } from "discord.js";
import SubCommand from "../../../base/classes/SubCommand";
import CustomClient from "../../../base/classes/CustomClient";
import OfficerDocumentModel, { OfficerDocumentSection } from "../../../base/schemas/OfficerDocument";
import { getOfficerDocSectionLabel } from "../../../utils/officerDocuments";
import logger from "../../../utils/logger";
import IConfig from "../../../base/interfaces/IConfig";

/**
 * @description Handles text for command processing.
 * @param value - Input value required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeText(value: string): string {
  return value.trim();
}

/**
 * @description Handles regex for command processing.
 * @param value - Input value required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * @description Parses url for command processing.
 * @param input - Input input required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
function parseUrl(input: string): string | null {
  try {
    const url = new URL(input);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * @description Resolves add role ids for command processing.
 * @param config - Input config required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolveAddRoleIds(config: IConfig): string[] {
  const genre = config.RankGenre;
  const ids = [
    genre?.NCO,
    genre?.SeniorNCO,
    genre?.Commissioned,
    genre?.Hicom,
  ].filter((id): id is string => Boolean(id));
  if (ids.length) return ids;
  return (config.logRoleIds ?? []).filter((id): id is string => Boolean(id));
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

export default class AddDocumentSubcommand extends SubCommand {
    /**
 * @description Initializes AddDocumentSubcommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "add.document" });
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

    const allowedRoleIds = resolveAddRoleIds(client.config);
    if (!allowedRoleIds.length) {
      await interaction.editReply({
        content: "NCO role IDs are not configured. Ask an admin to check config.",
      });
      return;
    }

    if (!hasAnyRole(member, allowedRoleIds)) {
      await interaction.editReply({
        content: "You need an NCO+ role to add documents.",
      });
      return;
    }

    const section = interaction.options.getString("section", true) as OfficerDocumentSection;
    const title = normalizeText(interaction.options.getString("title", true));
    const description = normalizeText(interaction.options.getString("description", true));
    const linkInput = interaction.options.getString("link", true);
    const link = parseUrl(linkInput);

    if (!title) {
      await interaction.editReply({ content: "Title cannot be empty." });
      return;
    }

    if (!description) {
      await interaction.editReply({ content: "Description cannot be empty." });
      return;
    }

    if (!link) {
      await interaction.editReply({ content: "Please provide a valid http/https link." });
      return;
    }

    try {
      const existing = await OfficerDocumentModel.findOne({
        section,
        title: { $regex: `^${escapeRegex(title)}$`, $options: "i" },
      }).lean();
      if (existing) {
        await interaction.editReply({
          content: "That document title already exists in this section.",
        });
        return;
      }

      await OfficerDocumentModel.create({
        section,
        title,
        description,
        link,
      });
    } catch (err) {
      logger.error("[add.document] Failed to save document", err);
      await interaction.editReply({ content: "Failed to save document. Check logs for details." });
      return;
    }

    const label = getOfficerDocSectionLabel(section);
    await interaction.editReply({
      content: `Document added to ${label}.`,
    });
  }
}
