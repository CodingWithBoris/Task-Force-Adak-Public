/**
 * @file src/commands/department/department.add.ts
 * @description Implements the department add command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { CacheType, ChatInputCommandInteraction, GuildMember } from "discord.js";
import SubCommand from "../../base/classes/SubCommand";
import CustomClient from "../../base/classes/CustomClient";
import DepartmentMemberModel from "../../base/schemas/DepartmentMember";
import {
  formatDepartmentRank,
  getRankRoleIdsForContext,
  hasSubDepartments,
  normalizeDepartmentRank,
  resolveDepartmentInfo,
  resolveDepartmentRankRoleId,
  resolveSubDepartmentInfo,
} from "../../utils/departmentConfig";
import logger from "../../utils/logger";
import { buildMessagePayload } from "../../utils/messages";

export default class DepartmentAddSubcommand extends SubCommand {
    /**
 * @description Initializes DepartmentAddSubcommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "department.add" });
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
    const target = interaction.options.getUser("user", true);
    const departmentInput = interaction.options.getString("department", true);
    const subDepartmentInput = interaction.options.getString("sub_department");
    const rankInput = interaction.options.getString("rank", true);

    const departmentInfo = resolveDepartmentInfo(client.config, departmentInput);
    if (!departmentInfo) {
      await interaction.editReply({ content: "That department is not configured." });
      return;
    }

    const rankKey = normalizeDepartmentRank(rankInput);
    if (!rankKey) {
      await interaction.editReply({ content: "That rank is not recognized." });
      return;
    }

    const departmentRequiresSub = hasSubDepartments(client.config, departmentInfo.label);
    let subDepartmentInfo = null;
    if (subDepartmentInput) {
      subDepartmentInfo = resolveSubDepartmentInfo(
        client.config,
        departmentInfo.label,
        subDepartmentInput,
      );
      if (!subDepartmentInfo) {
        await interaction.editReply({
          content: "That sub-department is not configured for the selected department.",
        });
        return;
      }
    } else if (departmentRequiresSub && rankKey !== "lead") {
      await interaction.editReply({
        content: "This department requires a sub-department for non-lead ranks.",
      });
      return;
    }

    const rankRoleId = resolveDepartmentRankRoleId(
      client.config,
      departmentInfo.label,
      rankKey,
      subDepartmentInfo?.name,
    );
    if (!rankRoleId) {
      await interaction.editReply({
        content: "That rank is not configured for the selected department/sub-department.",
      });
      return;
    }

    let member: GuildMember;
    try {
      member = await interaction.guild.members.fetch(target.id);
    } catch {
      await interaction.editReply({ content: "Unable to fetch that member." });
      return;
    }

    const subDepartmentName = subDepartmentInfo?.name ?? "";

    const existing = await DepartmentMemberModel.findOne({
      discordId: member.id,
      department: departmentInfo.label,
      subDepartment: subDepartmentName,
    });
    if (existing) {
      await interaction.editReply({
        content: "That member already has a record for this department/sub-department.",
      });
      return;
    }

    const rankRoleIds = getRankRoleIdsForContext(
      client.config,
      departmentInfo.label,
      subDepartmentInfo?.name,
    );

    const rolesToRemove = rankRoleIds.filter((roleId) => member.roles.cache.has(roleId));
    const rolesToAdd = [
      departmentInfo.roleId,
      subDepartmentInfo?.roleId,
      rankRoleId,
    ].filter(Boolean) as string[];
    const rolesToAddFiltered = rolesToAdd.filter((roleId) => !member.roles.cache.has(roleId));

    try {
      if (rolesToRemove.length) {
        await member.roles.remove(rolesToRemove);
      }
      if (rolesToAddFiltered.length) {
        await member.roles.add(rolesToAddFiltered);
      }
    } catch (err) {
      logger.error("[department.add] Failed to update roles", err);
      await interaction.editReply({
        content: "I could not update roles. Check my role permissions and hierarchy.",
      });
      return;
    }

    try {
      await DepartmentMemberModel.create({
        discordId: member.id,
        discordTag: member.user.tag,
        displayName: member.displayName,
        department: departmentInfo.label,
        subDepartment: subDepartmentName,
        rank: rankKey,
      });
    } catch (err) {
      logger.error("[department.add] Failed to save department record", err);
      await interaction.editReply({
        content: "Failed to save the department record. Check logs for details.",
      });
      return;
    }

    const description = [
      `${target.tag} added to **${departmentInfo.label}**`,
      subDepartmentInfo ? `Sub-department: **${subDepartmentInfo.name}**` : "Sub-department: None",
      `Rank: **${formatDepartmentRank(rankKey)}**`,
    ].join("\n");

    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Department Assignment Added",
        body: description,
      }),
    );
  }
}
