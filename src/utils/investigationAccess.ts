/**
 * @file src/utils/investigationAccess.ts
 * @description Provides reusable investigation access utilities that centralize shared helper behavior used throughout TF-A features.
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
 * @description Retrieves investigation role ids for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getInvestigationRoleIds(config: IConfig): string[] {
  const ids = new Set<string>();

  const deptRole =
    config.departments?.["Department of Investigation"] ??
    (config.Departments?.["Department of Investigation"] as string | undefined);
  addRoleId(ids, typeof deptRole === "string" ? deptRole : undefined);

  const subDeptRoles = config.subDepartments?.["Department of Investigation"];
  if (subDeptRoles) {
    for (const roleId of Object.values(subDeptRoles)) {
      addRoleId(ids, roleId);
    }
  }

  const rankConfig = config.departmentRanks?.["Department of Investigation"];
  if (rankConfig) {
    addRoleId(ids, rankConfig.lead);
    addRoleId(ids, rankConfig.senior);
    addRoleId(ids, rankConfig.officers);
    addRoleId(ids, rankConfig.junior);

    if (rankConfig.subDepartments) {
      for (const sub of Object.values(rankConfig.subDepartments)) {
        addRoleId(ids, sub.senior);
        addRoleId(ids, sub.officers);
        addRoleId(ids, sub.junior);
      }
    }
  }

  return [...ids];
}

/**
 * @description Checks whether investigation member meets expected conditions for shared utility behavior.
 * @param member - Input member required to evaluate the current condition.
 * @param config - Input config required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
export function isInvestigationMember(member: GuildMember, config: IConfig): boolean {
  const roleIds = getInvestigationRoleIds(config);
  if (!roleIds.length) return false;
  return member.roles.cache.some((role) => roleIds.includes(role.id));
}
