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

function formatCaseType(type: CaseType): string {
  return type === "External" ? "External Affairs" : "Foreign Affairs";
}

function formatInvestigators(ids: string[]): string {
  if (!ids.length) return "* None";
  return ids.map((id) => `* <@${id}>`).join("\n");
}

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
