/**
 * @file src/utils/caseMessages.ts
 * @description Provides reusable case messages utilities that centralize shared helper behavior used throughout TF-A features.
 */
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  TextDisplayBuilder,
} from "discord.js";
import { IInvestigationCase } from "../base/schemas/InvestigationCase";
import { CaseType } from "./caseConfig";

const STATUS_LABELS: Record<string, string> = {
  Pending: "Pending Review",
  Rejected: "Rejected",
  Unclaimed: "Unclaimed",
  Claimed: "Claimed",
  Completed: "Completed",
  Halted: "Case Halted",
  Reported: "Reported to PL5",
};

/**
 * @description Formats case type for shared utility behavior.
 * @param type - Input type required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatCaseType(type: CaseType): string {
  return type === "External" ? "External Affairs" : "Foreign Affairs";
}

/**
 * @description Formats investigators for shared utility behavior.
 * @param ids - Input ids required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatInvestigators(ids: string[]): string {
  if (!ids.length) return "* None";
  return ids.map((id) => `* <@${id}>`).join("\n");
}

/**
 * @description Builds case review container for shared utility behavior.
 * @param record - Input record required to build the required output.
 * @param guildName - Input guild name required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildCaseReviewContainer(
  record: IInvestigationCase,
  guildName: string,
): ContainerBuilder {
  const caseId = (record as any).id ?? String((record as any)._id ?? "");
  const lines = [
    `# Investigation Case Request`,
    `**Type:** ${formatCaseType(record.caseType)}`,
    `**Target:** <@${record.targetId}> | ${record.targetId}`,
    `**Status:** ${STATUS_LABELS[record.status] ?? record.status}`,
    record.requesterId ? `**Requested By:** <@${record.requesterId}>` : "",
    "",
    `**Reason:**`,
    `> ${record.reason}`,
    "",
    `**Case ID:** ${caseId}`,
  ].filter(Boolean);

  const body = new TextDisplayBuilder().setContent(lines.join("\n"));
  return new ContainerBuilder().addTextDisplayComponents(body);
}

/**
 * @description Builds case review action row for shared utility behavior.
 * @param caseId - Input case id required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildCaseReviewActionRow(caseId: string): ActionRowBuilder<ButtonBuilder> {
  const accept = new ButtonBuilder()
    .setCustomId(`case_review:accept:${caseId}`)
    .setLabel("Accept Case")
    .setStyle(ButtonStyle.Success);
  const reject = new ButtonBuilder()
    .setCustomId(`case_review:reject:${caseId}`)
    .setLabel("Reject Case")
    .setStyle(ButtonStyle.Danger);
  return new ActionRowBuilder<ButtonBuilder>().addComponents(accept, reject);
}

/**
 * @description Builds case forum container for shared utility behavior.
 * @param record - Input record required to build the required output.
 * @param guildName - Input guild name required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildCaseForumContainer(
  record: IInvestigationCase,
  guildName: string,
): ContainerBuilder {
  const caseId = (record as any).id ?? String((record as any)._id ?? "");
  const lines = [
    `# Investigation Case`,
    `**Type:** ${formatCaseType(record.caseType)}`,
    `**Target:** <@${record.targetId}> | ${record.targetId}`,
    `**Status:** ${STATUS_LABELS[record.status] ?? record.status}`,
    record.docUrl ? `**Document:** ${record.docUrl}` : "**Document:** Not linked",
    record.leadInvestigatorId
      ? `**Lead Investigator:** <@${record.leadInvestigatorId}>`
      : "**Lead Investigator:** Unassigned",
    `**Investigators:**`,
    `${formatInvestigators(record.investigatorIds ?? [])}`,
    "",
    `**Reason:**`,
    `> ${record.reason}`,
    "",
    `**Case ID:** ${caseId}`,
  ];

  const body = new TextDisplayBuilder().setContent(lines.join("\n"));
  return new ContainerBuilder().addTextDisplayComponents(body);
}

/**
 * @description Builds case forum action rows for shared utility behavior.
 * @param caseId - Input case id required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildCaseForumActionRows(caseId: string): ActionRowBuilder<ButtonBuilder>[] {
  const claim = new ButtonBuilder()
    .setCustomId(`case_forum:claim:${caseId}`)
    .setLabel("Claim Case")
    .setStyle(ButtonStyle.Primary);
  const join = new ButtonBuilder()
    .setCustomId(`case_forum:join:${caseId}`)
    .setLabel("Join Case")
    .setStyle(ButtonStyle.Secondary);
  const leave = new ButtonBuilder()
    .setCustomId(`case_forum:leave:${caseId}`)
    .setLabel("Leave Case")
    .setStyle(ButtonStyle.Secondary);
  const completed = new ButtonBuilder()
    .setCustomId(`case_forum:status:${caseId}:completed`)
    .setLabel("Complete Case")
    .setStyle(ButtonStyle.Success);
  const resume = new ButtonBuilder()
    .setCustomId(`case_forum:status:${caseId}:resume`)
    .setLabel("Resume Case")
    .setStyle(ButtonStyle.Secondary);
  const halted = new ButtonBuilder()
    .setCustomId(`case_forum:status:${caseId}:halted`)
    .setLabel("Halt Case")
    .setStyle(ButtonStyle.Danger);
  const reported = new ButtonBuilder()
    .setCustomId(`case_forum:status:${caseId}:reported`)
    .setLabel("Reported to PL5")
    .setStyle(ButtonStyle.Primary);

  const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(claim, join, leave);
  const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(completed, resume, halted, reported);

  return [row1, row2];
}
