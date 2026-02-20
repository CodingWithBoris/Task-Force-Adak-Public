/**
 * @file src/utils/logAccess.ts
 * @description Provides reusable log access utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { GuildMember } from "discord.js";
import IConfig from "../base/interfaces/IConfig";

/**
 * @description Adds role id for shared utility behavior.
 * @param set - Input set required to add new entries.
 * @param roleId - Input role id required to add new entries.
 * @returns Returns the computed result for this routine.
 */
function addRoleId(set: Set<string>, roleId?: string | null) {
  if (roleId && typeof roleId === "string") set.add(roleId);
}

/**
 * @description Retrieves event log role ids for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getEventLogRoleIds(config: IConfig): string[] {
  const ids = new Set<string>();
  const subDepts = config.subDepartments?.["Department of Entertainment"];
  if (subDepts) {
    addRoleId(ids, subDepts["Sub-Department of Lore/Operations"]);
    addRoleId(ids, subDepts["Sub-Department of Off-Duty Entertainment"]);
  }
  return [...ids];
}

/**
 * @description Checks whether use event logs meets expected conditions for shared utility behavior.
 * @param member - Input member required to evaluate the current condition.
 * @param config - Input config required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
export function canUseEventLogs(member: GuildMember, config: IConfig): boolean {
  const roleIds = getEventLogRoleIds(config);
  if (!roleIds.length) return false;
  return member.roles.cache.some((role) => roleIds.includes(role.id));
}
