/**
 * @file src/interactions/modals/application/reviewPanel.ts
 * @description Defines interaction handling for review panel, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  GuildMember,
  MessageFlagsBitField,
  SectionBuilder,
  SeparatorBuilder,
  TextChannel,
  TextDisplayBuilder,
} from "discord.js";
import { ThumbnailBuilder } from "@discordjs/builders";
import CustomClient from "../../../base/classes/CustomClient";
import { fetchRobloxProfile } from "../../../utils/roblox";
import { formatBlock } from "./helpers";
import logger from "../../../utils/logger";
import {
  APPLICATION_ASSIGN_PREFIX,
  ApplicationKind,
  ASSIGNMENT_SETS,
  ROLE_ASSIGNMENT_METADATA,
} from "./constants";

interface BaseReviewContext {
  kind: ApplicationKind;
  robloxUsername: string;
  robloxProfile: Awaited<ReturnType<typeof fetchRobloxProfile>>;
  validationIssues?: string[];
}

export interface EnlistmentReviewContext extends BaseReviewContext {
  kind: "enlist";
  age: number;
  timezone: string;
  stars: string;
  experience: string;
}

export interface AlliedReviewContext extends BaseReviewContext {
  kind: "allied";
  factionName: string;
  factionRole: string;
  notes: string;
}

export interface GuestReviewContext extends BaseReviewContext {
  kind: "guest";
  guestReason: string;
}

export type ReviewContext = EnlistmentReviewContext | AlliedReviewContext | GuestReviewContext;

/**
 * @description Sends review panel for interaction handling.
 * @param client - Input client required to send outgoing data.
 * @param member - Input member required to send outgoing data.
 * @param context - Input context required to send outgoing data.
 * @returns Resolves when the routine has finished.
 */
export async function sendReviewPanel(client: CustomClient, member: GuildMember, context: ReviewContext) {
  const channelId = client.config.applicationReviewChannelId;
  if (!channelId) {
    logger.warn("[ApplicationModal] applicationReviewChannelId not configured.");
    return;
  }

  const channel = await member.client.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    logger.warn("[ApplicationModal] Review channel missing or not text-based.");
    return;
  }

  const discordCreatedTs = Math.floor(member.user.createdTimestamp / 1000);
  const robloxCreatedTs = context.robloxProfile.created ? Math.floor(new Date(context.robloxProfile.created).getTime() / 1000) : null;

  const headerTitle =
    context.kind === "enlist"
      ? "Enlistment Application"
      : context.kind === "allied"
        ? "Allied / Affiliate Application"
        : "Guest Access Request";

  const headerText = new TextDisplayBuilder().setContent(`# ${headerTitle}\n### ${member.user.tag} (<@${member.id}>)`);

  const headerSection = new SectionBuilder()
    .addTextDisplayComponents(headerText)
    .setThumbnailAccessory(new ThumbnailBuilder().setURL(member.displayAvatarURL()));

  const accountInfoLines = [
    `-# Discord Tag: ${member.user.tag}`,
    `-# Discord ID: ${member.id}`,
    `-# Discord Created: <t:${discordCreatedTs}:F> (<t:${discordCreatedTs}:R>)`,
    `-# Roblox Username: **${context.robloxUsername}**`,
    `-# Roblox ID: ${context.robloxProfile.id}`,
    `-# Roblox Account Created: ${robloxCreatedTs ? `<t:${robloxCreatedTs}:F> (<t:${robloxCreatedTs}:R>)` : "Unknown"}`,
  ];

  if (context.kind === "enlist") {
    accountInfoLines.push(
      `-# Timezone: ${context.timezone}`,
      `-# Age: ${context.age}`,
      `-# Levels: ${context.stars || "None provided"}`,
    );
  }

  const accountSnapshot = new TextDisplayBuilder().setContent(`## Account Snapshot\n${accountInfoLines.join("\n")}`);

  let detailContent: string;
  if (context.kind === "enlist") {
    detailContent = [
      formatBlock("Past Faction & Extra Notes", context.experience),
    ].join("\n");
  } else if (context.kind === "allied") {
    const details = [
      "## Faction Details",
      `-# Name: ${context.factionName}`,
      `-# Position: ${context.factionRole}`,
    ];
    if (context.notes) {
      details.push("", formatBlock("Additional Notes", context.notes));
    }
    detailContent = details.join("\n");
  } else {
    detailContent = formatBlock("Guest Note", context.guestReason);
  }

  const detailsBlock = new TextDisplayBuilder().setContent(detailContent);

  const container = new ContainerBuilder()
    .addSectionComponents(headerSection)
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(2))
    .addTextDisplayComponents(accountSnapshot)
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1))
    .addTextDisplayComponents(detailsBlock);

  if (context.validationIssues?.length) {
    const issues = context.validationIssues.map((i) => `- ${i}`).join("\n");
    container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1));
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## Validation Issues\n${issues}`)
    );
  }

  if (context.kind !== "enlist") {
    const rows = buildAssignmentActionRows(member.id, context.kind);
    for (const row of rows) {
      container.addActionRowComponents(row);
    }
  }

  await (channel as TextChannel).send({
    content: "",
    flags: MessageFlagsBitField.Flags.IsComponentsV2,
    components: [container],
  });
}

/**
 * @description Builds assignment action rows for interaction handling.
 * @param targetMemberId - Input target member id required to build the required output.
 * @param kind - Input kind required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildAssignmentActionRows(
  targetMemberId: string,
  kind: Exclude<ApplicationKind, "enlist">,
): ActionRowBuilder<ButtonBuilder>[] {
  const keys = ASSIGNMENT_SETS[kind];
  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  let current = new ActionRowBuilder<ButtonBuilder>();
  let count = 0;

  for (const key of keys) {
    if (count === 5) {
      rows.push(current);
      current = new ActionRowBuilder<ButtonBuilder>();
      count = 0;
    }
    const metadata = ROLE_ASSIGNMENT_METADATA[key];
    current.addComponents(
      new ButtonBuilder()
        .setCustomId(`${APPLICATION_ASSIGN_PREFIX}:${key}:${targetMemberId}`)
        .setLabel(metadata.label)
        .setStyle(ButtonStyle.Success),
    );
    count += 1;
  }

  if (count > 0) {
    rows.push(current);
  }

  return rows;
}
