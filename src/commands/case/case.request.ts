/**
 * @file src/commands/case/case.request.ts
 * @description Implements the case request command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  CacheType,
  ChatInputCommandInteraction,
  MessageFlagsBitField,
} from "discord.js";
import SubCommand from "../../base/classes/SubCommand";
import CustomClient from "../../base/classes/CustomClient";
import InvestigationCaseModel from "../../base/schemas/InvestigationCase";
import { getCaseReviewChannelId, CaseType } from "../../utils/caseConfig";
import { buildCaseReviewActionRow, buildCaseReviewContainer } from "../../utils/caseMessages";
import logger from "../../utils/logger";

export default class CaseRequestSubcommand extends SubCommand {
    /**
 * @description Initializes CaseRequestSubcommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "case.request" });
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
    const type = interaction.options.getString("type", true) as CaseType;
    const targetId = interaction.options.getString("target_id", true).trim();
    const reason = interaction.options.getString("reason", true).trim();

    if (!targetId || !reason) {
      await interaction.editReply({ content: "Target ID and reason are required." });
      return;
    }

    const reviewChannelId = getCaseReviewChannelId(client.config);
    if (!reviewChannelId) {
      await interaction.editReply({ content: "Case review channel is not configured." });
      return;
    }

    const reviewChannel = await interaction.guild.channels.fetch(reviewChannelId).catch(() => null);
    if (!reviewChannel || !reviewChannel.isTextBased()) {
      await interaction.editReply({
        content: "Case review channel is missing or not text-based.",
      });
      return;
    }

    const record = await InvestigationCaseModel.create({
      caseType: type,
      targetId,
      reason,
      requesterId: interaction.user.id,
      requesterTag: interaction.user.tag,
      status: "Pending",
      reviewChannelId,
    });

    const container = buildCaseReviewContainer(record, interaction.guild.name);
    const actionRow = buildCaseReviewActionRow(record.id);

    try {
      const message = await (reviewChannel as any).send({
        components: [container, actionRow],
        flags: MessageFlagsBitField.Flags.IsComponentsV2,
      });
      await InvestigationCaseModel.updateOne(
        { _id: record._id },
        { reviewMessageId: message.id },
      ).exec();
    } catch (err) {
      logger.error("[case.request] Failed to post review message", err);
      await InvestigationCaseModel.updateOne({ _id: record._id }, { status: "Rejected" }).exec();
      await interaction.editReply({ content: "Failed to submit the case for review." });
      return;
    }

    await interaction.editReply({ content: "Case request submitted for review." });
  }
}
