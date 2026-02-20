/**
 * @file src/interactions/buttons/caseReviewButtons.ts
 * @description Defines interaction handling for case review buttons, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import {
  ButtonInteraction,
  ChannelType,
  MessageFlagsBitField,
  ThreadAutoArchiveDuration,
} from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import InvestigationCaseModel from "../../base/schemas/InvestigationCase";
import GoogleDocsService from "../../base/services/GoogleDocsService";
import {
  CaseType,
  getCaseForumChannelId,
  getCaseManagerRoleIds,
  getCaseTagIds,
} from "../../utils/caseConfig";
import { stripPrefix } from "../../utils/eid/eidCore";
import {
  buildCaseForumActionRows,
  buildCaseForumContainer,
  buildCaseReviewContainer,
} from "../../utils/caseMessages";
import logger from "../../utils/logger";
import { buildMessagePayload } from "../../utils/messages";

/**
 * @description Formats date label for interaction handling.
 * @param date - Input date required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatDateLabel(date: Date): string {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const year = date.getFullYear();
  return `${month}.${day}.${year}`;
}

/**
 * @description Handles case review button for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleCaseReviewButton(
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
        body: "You do not have permission to manage case reviews.",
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

  if (record.status !== "Pending") {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "warning",
        title: "Already Reviewed",
        body: "This case has already been reviewed.",
        flags: MessageFlagsBitField.Flags.Ephemeral,
      }),
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlagsBitField.Flags.Ephemeral });

  if (action === "reject") {
    record.status = "Rejected";
    await record.save();

    const container = buildCaseReviewContainer(record, interaction.guild.name);
    await interaction.message.edit({ components: [container] }).catch(() => null);
    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Case Rejected",
        body: "Case rejected.",
      }),
    );
    return;
  }

  if (action !== "accept") return;

  record.status = "Unclaimed";

  let docTitle = `Target | ${record.targetId}`;
  let discordNickname = "";
  let discordUsername = "";
  try {
    const member = await interaction.guild.members.fetch(record.targetId);
    const displayName = member.displayName?.trim();
    if (displayName) {
      const cleaned = stripPrefix(displayName) || displayName;
      docTitle = `${cleaned} | ${record.targetId}`;
    } else {
      docTitle = `${member.user.username} | ${record.targetId}`;
    }
    discordNickname = displayName || member.user.username;
    discordUsername = member.user.username;
  } catch {
    try {
      const user = await client.users.fetch(record.targetId);
      if (user?.username) {
        docTitle = `${user.username} | ${record.targetId}`;
        discordNickname = user.username;
        discordUsername = user.username;
      }
    } catch {
      // leave fallback title
    }
  }

  record.discordNickname = discordNickname || record.discordNickname || "";
  record.discordUsername = discordUsername || record.discordUsername || "";
  record.caseVersion = record.caseVersion || "1.0";
  record.caseOpenDate = record.caseOpenDate || formatDateLabel(new Date());
  if (!record.caseStatusLabel) {
    record.caseStatusLabel = record.caseType === "Foreign" ? "Accepted" : "Under Case";
  }
  if (!record.caseApproval && record.caseType === "Foreign") {
    record.caseApproval = "SDoFA Senior Officer";
  }
  if (!record.caseSecurity && record.caseType === "Foreign") {
    record.caseSecurity = "SDoEA and SDoFA";
  }
  if (!record.caseApproval && record.caseType === "External") {
    record.caseApproval = "SDoEA Senior Officer";
  }
  if (!record.caseSecurity && record.caseType === "External") {
    record.caseSecurity = "SDoEA";
  }
  record.allegations = record.allegations?.length ? record.allegations : [record.reason];
  if (record.caseType === "Foreign") {
    record.guildId = record.guildId || record.targetId;
  }

  try {
    const docsService = new GoogleDocsService(client);
    const folderOverride =
      record.caseType === "External"
        ? client.config.caseSystem?.externalDocFolderId
        : client.config.caseSystem?.foreignDocFolderId;
    const templateOverride =
      record.caseType === "External"
        ? client.config.caseSystem?.externalDocTemplateId
        : client.config.caseSystem?.foreignDocTemplateId;
    const created = await docsService.createCaseDocument(docTitle, folderOverride, templateOverride);
    record.docId = created.documentId;
    record.docUrl = created.documentUrl;

    if (record.caseType === "External") {
      const approval = record.caseApproval ?? "";
      const security = record.caseSecurity ?? "";
      const statusLabel = record.caseStatusLabel ?? "";
      await docsService.replacePlaceholders(record.docId, {
        "{{Discord Nickname}}": record.discordNickname || "",
        "{{Discord Username}}": record.discordUsername || "",
        "{{Discord ID}}": record.targetId,
        "{{Roblox_Username}}": record.robloxUsername ?? "",
        "{{Roblox_ID}}": record.robloxId ?? "",
        "{{Age}}": record.age ?? "",
        "{{CASE_VERSION}}": record.caseVersion ?? "1.0",
        "{{DATE}}": record.caseOpenDate ?? "",
        "{{CASE_APPROVAL}}": approval,
        "{{CASE_APPROVAL}}}": approval,
        "{{CASE_SECURITY}}": security,
        "{{CASE_STATUS}}": statusLabel,
      });

      await docsService.replaceBetweenMarkers(
        record.docId,
        "{{Factions_Start}}",
        "{{Factions_End}}",
        record.currentFactions ?? [],
      );
      await docsService.replaceBetweenMarkers(
        record.docId,
        "{{GuildId_Start}}",
        "{{GuildId_End}}",
        record.guildIds ?? [],
      );
      await docsService.replaceBetweenMarkers(
        record.docId,
        "{{Allegations_Start}}",
        "{{Allegations_End}}",
        record.allegations ?? [],
      );
      await docsService.replaceBetweenMarkers(
        record.docId,
        "{{Investigators_Start}}",
        "{{Investigators_End}}",
        [],
      );
    } else {
      const approval = record.caseApproval ?? "";
      const security = record.caseSecurity ?? "";
      const statusLabel = record.caseStatusLabel ?? "";
      await docsService.replacePlaceholders(record.docId, {
        "{{Faction_Name}}": record.factionName ?? "",
        "{{Owner_Discord_ID}}": record.ownerDiscordId ?? "",
        "{{Owner_Roblox_ID}}": record.ownerRobloxId ?? "",
        "{{Guild_ID}}": record.guildId ?? record.targetId,
        "{{Server_OwnerID}}": record.ownerDiscordId ?? "",
        "{{Server_Owner_RblxID}}": record.ownerRobloxId ?? "",
        "{{Discord_Server_ID}}": record.guildId ?? record.targetId,
        "{{CASE_VERSION}}": record.caseVersion ?? "1.0",
        "{{DATE}}": record.caseOpenDate ?? "",
        "{{CASE_APPROVAL}}": approval,
        "{{CASE_APPROVAL}}}": approval,
        "{{CASE_SECURITY}}": security,
        "{{CASE_STATUS}}": statusLabel,
      });
    }
  } catch (err) {
    logger.error("[CaseReview] Failed to create Google Doc", err);
  }

  const forumChannelId = getCaseForumChannelId(client.config, record.caseType as CaseType);
  if (!forumChannelId) {
    await interaction.editReply(
      buildMessagePayload({
        tone: "error",
        title: "Forum Not Configured",
        body: "Forum channel not configured for this case type.",
      }),
    );
    return;
  }

  const forumChannel = await interaction.guild.channels.fetch(forumChannelId).catch(() => null);
  if (!forumChannel || forumChannel.type !== ChannelType.GuildForum) {
    await interaction.editReply(
      buildMessagePayload({
        tone: "error",
        title: "Forum Unavailable",
        body: "Forum channel is missing or invalid.",
      }),
    );
    return;
  }

  const container = buildCaseForumContainer(record, interaction.guild.name);
  const rows = buildCaseForumActionRows(record.id);
  const tagIds = getCaseTagIds(client.config);
  const appliedTags = tagIds.underCase ? [tagIds.underCase] : [];

  try {
    const thread = await forumChannel.threads.create({
      name: `<@${record.targetId}> | ${record.targetId}`,
      autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
      appliedTags,
      message: {
        components: [container, ...rows],
        flags: MessageFlagsBitField.Flags.IsComponentsV2,
      },
    });
    record.forumChannelId = forumChannelId;
    record.forumThreadId = thread.id;
    await record.save();
  } catch (err) {
    logger.error("[CaseReview] Failed to create forum post", err);
    await interaction.editReply(
      buildMessagePayload({
        tone: "error",
        title: "Forum Post Failed",
        body: "Failed to create forum post for this case.",
      }),
    );
    return;
  }

  const reviewContainer = buildCaseReviewContainer(record, interaction.guild.name);
  await interaction.message.edit({ components: [reviewContainer] }).catch(() => null);
  await interaction.editReply(
    buildMessagePayload({
      tone: "success",
      title: "Case Accepted",
      body: "Case accepted and posted to the forum.",
    }),
  );
}
