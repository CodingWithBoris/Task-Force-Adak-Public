/**
 * @file src/interactions/buttons/caseForumButtons.ts
 * @description Defines interaction handling for case forum buttons, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  MessageFlagsBitField,
} from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import InvestigationCaseModel from "../../base/schemas/InvestigationCase";
import InvestigatorProfileModel from "../../base/schemas/InvestigatorProfile";
import GoogleDocsService from "../../base/services/GoogleDocsService";
import {
  getCaseManagerRoleIds,
  getCaseTagIds,
} from "../../utils/caseConfig";
import {
  buildCaseForumActionRows,
  buildCaseForumContainer,
} from "../../utils/caseMessages";
import logger from "../../utils/logger";
import { buildMessagePayload } from "../../utils/messages";

const FINAL_STATUSES = new Set(["Completed", "Halted", "Reported", "Rejected"]);

/**
 * @description Retrieves emails for user for interaction handling.
 * @param discordId - Input discord id required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
async function getEmailsForUser(discordId: string): Promise<string[]> {
  const profile = await InvestigatorProfileModel.findOne({ discordId }).lean();
  return profile?.emails ?? [];
}

/**
 * @description Formats investigator lines for interaction handling.
 * @param guild - Input guild required to format outgoing content.
 * @param ids - Input ids required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatInvestigatorLines(
  guild: ButtonInteraction["guild"],
  ids: string[],
): string[] {
  if (!guild) return ids.map((id) => id);
  return ids.map((id) => {
    const member = guild.members.cache.get(id);
    if (member) {
      return `${member.displayName} (${id})`;
    }
    return id;
  });
}

/**
 * @description Updates forum message for interaction handling.
 * @param interaction - Input interaction required to update existing data.
 * @param record - Input record required to update existing data.
 * @returns Completes after applying side effects for this routine.
 */
async function updateForumMessage(
  interaction: ButtonInteraction,
  record: any,
): Promise<void> {
  const guild = interaction.guild;
  if (!guild) return;
  let thread = interaction.channel && interaction.channel.isThread() ? interaction.channel : null;
  if (!thread && record.forumThreadId) {
    const fetched = await guild.channels.fetch(record.forumThreadId).catch(() => null);
    if (fetched && fetched.isThread()) {
      thread = fetched;
    }
  }
  if (!thread || !thread.isThread()) return;

  const starter = await thread.fetchStarterMessage().catch(() => null);
  if (!starter) return;

  const container = buildCaseForumContainer(record, interaction.guild?.name ?? "Unknown");
  const rows = buildCaseForumActionRows(record.id);
  await starter.edit({ components: [container, ...rows] }).catch(() => null);
}

/**
 * @description Handles case forum button for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleCaseForumButton(
  client: CustomClient,
  interaction: ButtonInteraction,
): Promise<void> {
  if (!interaction.inGuild() || !interaction.guild) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Guild Required",
        body: "This action must be used in a server.",
        flags: MessageFlagsBitField.Flags.Ephemeral,
      }),
    });
    return;
  }

  const parts = interaction.customId.split(":");
  if (parts.length < 3) return;
  const action = parts[1];
  const caseId = parts[2];
  const tagKey = parts[3];

  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  if (!member) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Role Check Failed",
        body: "Unable to verify your roles.",
        flags: MessageFlagsBitField.Flags.Ephemeral,
      }),
    });
    return;
  }

  const managerRoles = getCaseManagerRoleIds(client.config);
  if (!managerRoles.length || !member.roles.cache.some((role) => managerRoles.includes(role.id))) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Permission Required",
        body: "You do not have permission to manage cases.",
        flags: MessageFlagsBitField.Flags.Ephemeral,
      }),
    });
    return;
  }

  const record = await InvestigationCaseModel.findById(caseId).exec();
  if (!record) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Case Not Found",
        body: "Case not found.",
        flags: MessageFlagsBitField.Flags.Ephemeral,
      }),
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlagsBitField.Flags.Ephemeral });

  if (FINAL_STATUSES.has(record.status)) {
    const allowStatusChange =
      action === "status" &&
      (tagKey === "reported" || tagKey === "resume") &&
      record.status !== "Reported" &&
      record.status !== "Rejected";
    if (!allowStatusChange) {
      await interaction.editReply(
        buildMessagePayload({
          tone: "warning",
          title: "Already Finalized",
          body: "This case is already finalized.",
        }),
      );
      return;
    }
  }

  if (action === "claim") {
    if (record.leadInvestigatorId) {
      await interaction.editReply(
        buildMessagePayload({
          tone: "warning",
          title: "Already Assigned",
          body: "This case already has a lead investigator.",
        }),
      );
      return;
    }

    const emails = await getEmailsForUser(interaction.user.id);
    if (!emails.length) {
      await interaction.editReply(
        buildMessagePayload({
          tone: "warning",
          title: "Email Required",
          body: "No investigator email on file. A Senior or Lead must add it first.",
        }),
      );
      return;
    }

    record.leadInvestigatorId = interaction.user.id;
    if (!record.investigatorIds.includes(interaction.user.id)) {
      record.investigatorIds.push(interaction.user.id);
    }
    record.status = "Claimed";
    await record.save();

    if (record.docId) {
      const docsService = new GoogleDocsService(client);
      await docsService.addEditors(record.docId, emails);
      await docsService.replaceBetweenMarkers(
        record.docId,
        "{{Investigators_Start}}",
        "{{Investigators_End}}",
        formatInvestigatorLines(interaction.guild, record.investigatorIds),
      );
    }

    await updateForumMessage(interaction, record);
    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Case Claimed",
        body: "Case claimed. You are now the lead investigator.",
      }),
    );
    return;
  }

  if (action === "join") {
    if (record.investigatorIds.includes(interaction.user.id)) {
      await interaction.editReply(
        buildMessagePayload({
          tone: "warning",
          title: "Already Assigned",
          body: "You are already an investigator on this case.",
        }),
      );
      return;
    }

    const emails = await getEmailsForUser(interaction.user.id);
    if (!emails.length) {
      await interaction.editReply(
        buildMessagePayload({
          tone: "warning",
          title: "Email Required",
          body: "No investigator email on file. A Senior or Lead must add it first.",
        }),
      );
      return;
    }

    record.investigatorIds.push(interaction.user.id);
    if (!record.leadInvestigatorId) record.status = "Unclaimed";
    await record.save();

    if (record.docId) {
      const docsService = new GoogleDocsService(client);
      await docsService.addEditors(record.docId, emails);
      await docsService.replaceBetweenMarkers(
        record.docId,
        "{{Investigators_Start}}",
        "{{Investigators_End}}",
        formatInvestigatorLines(interaction.guild, record.investigatorIds),
      );
    }

    await updateForumMessage(interaction, record);
    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Case Updated",
        body: "You have joined this case.",
      }),
    );
    return;
  }

  if (action === "leave") {
    if (!record.investigatorIds.includes(interaction.user.id)) {
      await interaction.editReply(
        buildMessagePayload({
          tone: "warning",
          title: "Not Listed",
          body: "You are not listed as an investigator.",
        }),
      );
      return;
    }

    if (record.leadInvestigatorId === interaction.user.id) {
      const confirmRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`case_forum:leave_confirm:${record.id}`)
          .setLabel("Confirm Leave")
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId(`case_forum:leave_cancel:${record.id}`)
          .setLabel("Cancel")
          .setStyle(ButtonStyle.Secondary),
      );
      const confirmPrompt = buildMessagePayload({
        tone: "warning",
        title: "Confirm Leave",
        body: "You are the lead investigator. Are you sure you want to leave this case?",
      });

      await interaction.editReply({
        ...confirmPrompt,
        components: [...confirmPrompt.components, confirmRow],
      });
      return;
    }

    record.investigatorIds = record.investigatorIds.filter((id: string) => id !== interaction.user.id);
    await record.save();
    if (record.docId) {
      const docsService = new GoogleDocsService(client);
      await docsService.replaceBetweenMarkers(
        record.docId,
        "{{Investigators_Start}}",
        "{{Investigators_End}}",
        formatInvestigatorLines(interaction.guild, record.investigatorIds),
      );
    }
    await updateForumMessage(interaction, record);
    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Case Updated",
        body: "You have left the case.",
      }),
    );
    return;
  }

  if (action === "leave_confirm") {
    if (record.leadInvestigatorId !== interaction.user.id) {
      await interaction.editReply(
        buildMessagePayload({
          tone: "error",
          title: "Not Allowed",
          body: "Only the lead investigator can confirm this.",
        }),
      );
      return;
    }

    record.leadInvestigatorId = undefined;
    record.investigatorIds = record.investigatorIds.filter((id: string) => id !== interaction.user.id);
    record.status = "Unclaimed";
    await record.save();
    if (record.docId) {
      const docsService = new GoogleDocsService(client);
      await docsService.replaceBetweenMarkers(
        record.docId,
        "{{Investigators_Start}}",
        "{{Investigators_End}}",
        formatInvestigatorLines(interaction.guild, record.investigatorIds),
      );
    }

    await updateForumMessage(interaction, record);
    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Case Updated",
        body: "You left the case as lead investigator.",
      }),
    );
    return;
  }

  if (action === "leave_cancel") {
    await interaction.editReply(
      buildMessagePayload({
        tone: "info",
        title: "Leave Cancelled",
        body: "Leave cancelled.",
      }),
    );
    return;
  }

  if (action === "status") {
    const tagIds = getCaseTagIds(client.config);
    const statusMap: Record<string, { status: any; tagId?: string }> = {
      resume: { status: record.leadInvestigatorId ? "Claimed" : "Unclaimed", tagId: tagIds.underCase },
      completed: { status: "Completed", tagId: tagIds.completed },
      halted: { status: "Halted", tagId: tagIds.halted },
      reported: { status: "Reported", tagId: tagIds.reported },
    };

    const target = statusMap[tagKey ?? ""];
    if (!target) {
      await interaction.editReply(
        buildMessagePayload({
          tone: "error",
          title: "Unknown Action",
          body: "Unknown tag action.",
        }),
      );
      return;
    }

    record.status = target.status;
    const statusLabelMap: Record<string, string> = {
      resume: "Under Case",
      completed: "Closed Case",
      halted: "Case Halted",
      reported: "Reported to PL5",
    };
    record.caseStatusLabel = statusLabelMap[tagKey ?? ""] ?? record.caseStatusLabel;
    await record.save();

    const thread =
      interaction.channel && interaction.channel.isThread()
        ? interaction.channel
        : record.forumThreadId
          ? await interaction.guild.channels.fetch(record.forumThreadId).catch(() => null)
          : null;

    if (thread && thread.isThread()) {
      if (target.tagId) {
        await thread.setAppliedTags([target.tagId]).catch((err) =>
          logger.warn("[CaseForum] Failed to set tags", err),
        );
      }
    }

    if (record.docId && record.caseStatusLabel) {
      const docsService = new GoogleDocsService(client);
      await docsService.replacePlaceholders(record.docId, {
        "{{CASE_STATUS}}": record.caseStatusLabel,
      });
    }

    await updateForumMessage(interaction, record);
    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Status Updated",
        body: "Case status updated.",
      }),
    );
    return;
  }

  await interaction.editReply(
    buildMessagePayload({
      tone: "error",
      title: "Unknown Action",
      body: "Unknown case action.",
    }),
  );
}
