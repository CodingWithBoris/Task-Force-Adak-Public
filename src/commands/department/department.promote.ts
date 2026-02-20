/**
 * @file src/commands/department/department.promote.ts
 * @description Implements the department promote command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { CacheType, ChatInputCommandInteraction, GuildMember } from "discord.js";
import SubCommand from "../../base/classes/SubCommand";
import CustomClient from "../../base/classes/CustomClient";
import DepartmentMemberModel from "../../base/schemas/DepartmentMember";
import {
  formatDepartmentRank,
  getRankOrderForContext,
  getRankRoleIdsForContext,
  normalizeDepartmentRank,
  resolveDepartmentInfo,
  resolveDepartmentRankRoleId,
  resolveSubDepartmentInfo,
} from "../../utils/departmentConfig";
import logger from "../../utils/logger";
import { buildMessagePayload } from "../../utils/messages";

/**
 * @description Handles sub department for command processing.
 * @param label - Input label required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function describeSubDepartment(label?: string): string {
  return label ? `Sub-department: **${label}**` : "Sub-department: None";
}

export default class DepartmentPromoteSubcommand extends SubCommand {
    /**
 * @description Initializes DepartmentPromoteSubcommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "department.promote" });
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

    const departmentInfo = resolveDepartmentInfo(client.config, departmentInput);
    if (!departmentInfo) {
      await interaction.editReply({ content: "That department is not configured." });
      return;
    }

    let member: GuildMember;
    try {
      member = await interaction.guild.members.fetch(target.id);
    } catch {
      await interaction.editReply({ content: "Unable to fetch that member." });
      return;
    }

    let entry = null;
    let subDepartmentName = "";
    if (subDepartmentInput) {
      const subDepartmentInfo = resolveSubDepartmentInfo(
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
      subDepartmentName = subDepartmentInfo.name;
      entry = await DepartmentMemberModel.findOne({
        discordId: member.id,
        department: departmentInfo.label,
        subDepartment: subDepartmentName,
      });
    } else {
      const entries = await DepartmentMemberModel.find({
        discordId: member.id,
        department: departmentInfo.label,
      }).exec();
      if (!entries.length) {
        await interaction.editReply({
          content: "No department record found for that member in this department.",
        });
        return;
      }
      if (entries.length > 1) {
        const subLabels = entries
          .map((item) => item.subDepartment || "None")
          .sort()
          .join(", ");
        await interaction.editReply({
          content: `Multiple sub-departments found. Specify one: ${subLabels}`,
        });
        return;
      }
      entry = entries[0];
      subDepartmentName = entry.subDepartment || "";
    }

    if (!entry) {
      await interaction.editReply({
        content: "No department record found for that member in this department/sub-department.",
      });
      return;
    }

    const currentRank = normalizeDepartmentRank(entry.rank);
    const rankOrder = getRankOrderForContext(
      client.config,
      departmentInfo.label,
      subDepartmentName || undefined,
    );
    if (!rankOrder.length) {
      await interaction.editReply({
        content: "No rank configuration found for this department/sub-department.",
      });
      return;
    }

    if (!currentRank) {
      await interaction.editReply({
        content: "The current rank for this member is not configured.",
      });
      return;
    }
    const currentIndex = rankOrder.indexOf(currentRank);
    if (currentIndex === -1) {
      await interaction.editReply({
        content: "The current rank for this member is not configured.",
      });
      return;
    }
    if (currentIndex >= rankOrder.length - 1) {
      await interaction.editReply({ content: "That member is already at the highest rank." });
      return;
    }

    const nextRank = rankOrder[currentIndex + 1];
    const nextRoleId = resolveDepartmentRankRoleId(
      client.config,
      departmentInfo.label,
      nextRank,
      subDepartmentName || undefined,
    );
    if (!nextRoleId) {
      await interaction.editReply({
        content: "The next rank role is not configured.",
      });
      return;
    }

    const subDepartmentInfo = subDepartmentName
      ? resolveSubDepartmentInfo(client.config, departmentInfo.label, subDepartmentName)
      : null;

    const rankRoleIds = getRankRoleIdsForContext(
      client.config,
      departmentInfo.label,
      subDepartmentName || undefined,
    );
    const rolesToRemove = rankRoleIds.filter((roleId) => member.roles.cache.has(roleId));
    const rolesToAdd = [
      departmentInfo.roleId,
      subDepartmentInfo?.roleId,
      nextRoleId,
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
      logger.error("[department.promote] Failed to update roles", err);
      await interaction.editReply({
        content: "I could not update roles. Check my role permissions and hierarchy.",
      });
      return;
    }

    entry.rank = nextRank;
    entry.displayName = member.displayName;
    entry.discordTag = member.user.tag;
    await entry.save();

    const description = [
      `${target.tag} promoted in **${departmentInfo.label}**`,
      describeSubDepartment(subDepartmentName || undefined),
      `Rank: **${formatDepartmentRank(currentRank)}** -> **${formatDepartmentRank(nextRank)}**`,
    ].join("\n");

    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Department Promotion",
        body: description,
      }),
    );
  }
}
