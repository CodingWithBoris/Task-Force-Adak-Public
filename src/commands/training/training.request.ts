/**
 * @file src/commands/training/training.request.ts
 * @description Implements the training request command flow, including interaction parsing, validation, persistence, and forum posting for TF-A operations.
 */
import {
  CacheType,
  ChannelType,
  ChatInputCommandInteraction,
  GuildMember,
} from "discord.js";
import SubCommand from "../../base/classes/SubCommand";
import CustomClient from "../../base/classes/CustomClient";
import TrainingInvestigationModel from "../../base/schemas/TrainingInvestigation";
import IConfig from "../../base/interfaces/IConfig";
import { resolveDepartmentInfo, resolveDepartmentRankConfig } from "../../utils/departmentConfig";
import logger from "../../utils/logger";

const TRAINING_FORUM_CHANNEL_ID = "1471806659939532983";

/**
 * @description Retrieves training request role ids for command processing.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getTrainingRequestRoleIds(config: IConfig): string[] {
  const ids = new Set<string>();

  const department = resolveDepartmentInfo(config, "Department of Training");
  if (department?.roleId) ids.add(String(department.roleId));

  const rankConfig = resolveDepartmentRankConfig(config, "Department of Training");
  if (rankConfig?.lead) ids.add(String(rankConfig.lead));
  if (rankConfig?.senior) ids.add(String(rankConfig.senior));
  if (rankConfig?.officers) ids.add(String(rankConfig.officers));
  if (rankConfig?.junior) ids.add(String(rankConfig.junior));

  return [...ids];
}

export default class TrainingRequestSubcommand extends SubCommand {
    /**
 * @description Initializes TrainingRequestSubcommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
  constructor(client: CustomClient) {
    super(client, { name: "training.request" });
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

    let member: GuildMember;
    try {
      member = await interaction.guild.members.fetch(interaction.user.id);
    } catch {
      await interaction.editReply({ content: "Unable to verify your member roles." });
      return;
    }

    const allowedRoleIds = getTrainingRequestRoleIds(this.client.config);
    if (!allowedRoleIds.length || !member.roles.cache.some((role) => allowedRoleIds.includes(role.id))) {
      await interaction.editReply({
        content: "You must be in the Department of Training to use this command.",
      });
      return;
    }

    const title = interaction.options.getString("title", true).trim();

    if (!title) {
      await interaction.editReply({ content: "Document title is required." });
      return;
    }

    const forumChannel = await interaction.guild.channels.fetch(TRAINING_FORUM_CHANNEL_ID).catch(() => null);
    if (!forumChannel) {
      await interaction.editReply({ content: "Training forum channel is missing or not accessible." });
      return;
    }

    const record = await TrainingInvestigationModel.create({
      investigationType: "Internal",
      targetId: title,
      reason: title,
      requesterId: interaction.user.id,
      requesterTag: interaction.user.tag,
      status: "Pending",
      forumChannelId: TRAINING_FORUM_CHANNEL_ID,
    });

    try {
      let messageId: string | undefined;
      const threadTitle = title.length > 80 ? `${title.slice(0, 77)}...` : title;

      if (forumChannel.type === ChannelType.GuildForum) {
        const created = await forumChannel.threads.create({
          name: `Training ${record.id} - ${threadTitle}`,
          reason: "Training investigation created",
          message: {
            content: `Training document request created by ${interaction.user.tag}\nDocument Title: ${title}`,
          },
        });
        messageId = created.id;
      } else if (forumChannel.isTextBased() && "send" in forumChannel) {
        const sent = await forumChannel
          .send({ content: `Training document request: ${title}` })
          .catch(() => null);
        messageId = sent?.id;
      } else {
        await interaction.editReply({
          content: "Training forum channel must be a forum or text channel.",
        });
        return;
      }

      if (messageId) {
        await TrainingInvestigationModel.updateOne(
          { _id: record._id },
          { forumThreadId: messageId },
        ).exec();
      }
    } catch (err) {
      logger.error("[training.request] Failed to post training forum thread", err);
      await TrainingInvestigationModel.updateOne({ _id: record._id }, { status: "Rejected" }).exec();
      await interaction.editReply({ content: "Failed to submit the training investigation." });
      return;
    }

    await interaction.editReply({ content: "Training investigation submitted." });
  }
}
