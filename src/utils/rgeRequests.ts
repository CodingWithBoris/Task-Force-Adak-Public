/**
 * @file src/utils/rgeRequests.ts
 * @description Provides reusable rge requests utilities that centralize shared helper behavior used throughout TF-A features.
 */
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  TextDisplayBuilder,
} from "discord.js";
import IConfig from "../base/interfaces/IConfig";
import { IRgeRequest, RgeRequestStatus } from "../base/schemas/RgeRequest";
import {
  resolveDepartmentInfo,
  resolveDepartmentRankConfig,
  resolveSubDepartmentInfo,
} from "./departmentConfig";

type RequestAction = "accept" | "hold" | "deny" | "complete" | "drop";

const STATUS_LABELS: Record<RgeRequestStatus, string> = {
  pending: "Pending Review",
  accepted: "Accepted",
  hold: "Until Further Notice",
  denied: "Denied",
  completed: "Completed",
  dropped: "Dropped",
};

const TITLE_SUFFIX: Record<RgeRequestStatus, string> = {
  pending: "",
  accepted: " (Accepted)",
  hold: " (Until Further Notice)",
  denied: " (Denied)",
  completed: " (Completed)",
  dropped: " (Dropped)",
};

/**
 * @description Formats block for shared utility behavior.
 * @param label - Input label required to format outgoing content.
 * @param value - Input value required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatBlock(label: string, value?: string): string {
  if (!value) return `**${label}:** None provided`;
  const quoted = value
    .split(/\r?\n/)
    .map((line) => (line.trim().length ? `> ${line}` : "> "))
    .join("\n");
  return `**${label}:**\n${quoted}`;
}

/**
 * @description Builds rge request container for shared utility behavior.
 * @param request - Input request required to build the required output.
 * @param config - Input config required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildRgeRequestContainer(request: IRgeRequest, config: IConfig): ContainerBuilder {
  const statusLabel = STATUS_LABELS[request.status];
  const titleSuffix = TITLE_SUFFIX[request.status];
  const title = `# RGE Map Request - ${request.title}${titleSuffix}`;
  const requesterLine = `**Requester:** <@${request.requesterId}> (${request.requesterTag})`;
  const statusLine = `**Status:** ${statusLabel}`;
  const acceptedBy =
    request.acceptedById && request.acceptedByTag
      ? `**Handled By:** <@${request.acceptedById}> (${request.acceptedByTag})`
      : "";

  const deptRoleId = resolveDepartmentInfo(config, "Department of Real-time Game Editor")?.roleId;
  const rgeMention = deptRoleId ? `**RGE:** <@&${deptRoleId}>` : "";

  const lines = [title, statusLine, requesterLine];
  if (acceptedBy) lines.push(acceptedBy);
  if (rgeMention) lines.push(rgeMention);
  lines.push(
    "",
    formatBlock("Description", request.description),
    "",
    formatBlock("Needs", request.needs),
    "",
    formatBlock("Wants", request.wants),
    "",
    `**Request ID:** ${request.requestId}`
  );

  const body = new TextDisplayBuilder().setContent(lines.join("\n"));
  return new ContainerBuilder().addTextDisplayComponents(body);
}

/**
 * @description Builds rge request action row for shared utility behavior.
 * @param status - Input status required to build the required output.
 * @param requestId - Input request id required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildRgeRequestActionRow(
  status: RgeRequestStatus,
  requestId: string
): ActionRowBuilder<ButtonBuilder> | null {
  if (status === "pending" || status === "hold") {
    const accept = new ButtonBuilder()
      .setCustomId(`rge_request:accept:${requestId}`)
      .setLabel("Accept")
      .setStyle(ButtonStyle.Success);
    const hold = new ButtonBuilder()
      .setCustomId(`rge_request:hold:${requestId}`)
      .setLabel("Until Further Notice")
      .setStyle(ButtonStyle.Secondary);
    const deny = new ButtonBuilder()
      .setCustomId(`rge_request:deny:${requestId}`)
      .setLabel("Deny")
      .setStyle(ButtonStyle.Danger);
    return new ActionRowBuilder<ButtonBuilder>().addComponents(accept, hold, deny);
  }

  if (status === "accepted") {
    const complete = new ButtonBuilder()
      .setCustomId(`rge_request:complete:${requestId}`)
      .setLabel("Completed")
      .setStyle(ButtonStyle.Success);
    const drop = new ButtonBuilder()
      .setCustomId(`rge_request:drop:${requestId}`)
      .setLabel("Dropped")
      .setStyle(ButtonStyle.Danger);
    return new ActionRowBuilder<ButtonBuilder>().addComponents(complete, drop);
  }

  return null;
}

/**
 * @description Retrieves rge request channel id for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getRgeRequestChannelId(config: IConfig): string | null {
  return config.rgeRequests?.requestChannelId ?? null;
}

/**
 * @description Retrieves rge forum channel id for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getRgeForumChannelId(config: IConfig): string | null {
  return config.rgeRequests?.forumChannelId ?? null;
}

/**
 * @description Retrieves rge forum tag ids for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getRgeForumTagIds(config: IConfig): Record<string, string> {
  return config.rgeRequests?.forumTagIds ?? {};
}

/**
 * @description Retrieves rge decision role ids for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getRgeDecisionRoleIds(config: IConfig): string[] {
  const ids = new Set<string>();
  const rankConfig = resolveDepartmentRankConfig(config, "Department of Real-time Game Editor");
  if (rankConfig?.lead) ids.add(String(rankConfig.lead));
  if (rankConfig?.senior) ids.add(String(rankConfig.senior));
  const subRanks = rankConfig?.subDepartments ?? {};
  for (const sub of Object.values(subRanks)) {
    if (sub?.senior) ids.add(String(sub.senior));
  }
  return [...ids];
}

/**
 * @description Retrieves rge member role ids for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getRgeMemberRoleIds(config: IConfig): string[] {
  const ids = new Set<string>();
  const department = resolveDepartmentInfo(config, "Department of Real-time Game Editor");
  if (department?.roleId) ids.add(String(department.roleId));

  const subMap = config.subDepartments ?? {};
  const subKey = Object.keys(subMap).find(
    (key) => key.toLowerCase() === "department of real-time game editor".toLowerCase()
  );
  const subDepartments = subKey ? subMap[subKey] : null;
  if (subDepartments) {
    for (const roleId of Object.values(subDepartments)) {
      if (roleId) ids.add(String(roleId));
    }
  }

  return [...ids];
}

/**
 * @description Retrieves rge request role ids for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getRgeRequestRoleIds(config: IConfig): string[] {
  const ids = new Set<string>();
  const training = resolveDepartmentInfo(config, "Department of Training");
  if (training?.roleId) ids.add(String(training.roleId));

  const operations =
    resolveSubDepartmentInfo(
      config,
      "Department of Entertainment",
      "Sub-Department of Operations"
    ) ??
    resolveSubDepartmentInfo(
      config,
      "Department of Entertainment",
      "Sub-Department of Lore/Operations"
    );
  if (operations?.roleId) ids.add(String(operations.roleId));

  return [...ids];
}

/**
 * @description Checks whether rge decision action meets expected conditions for shared utility behavior.
 * @param action - Input action required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
export function isRgeDecisionAction(action: string): action is RequestAction {
  return ["accept", "hold", "deny", "complete", "drop"].includes(action);
}
