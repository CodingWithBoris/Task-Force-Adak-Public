/**
 * @file src/utils/loreOps.ts
 * @description Provides reusable lore ops utilities that centralize shared helper behavior used throughout TF-A features.
 */
import IConfig from "../base/interfaces/IConfig";
import { getRankRoleIdsForContext, resolveSubDepartmentInfo } from "./departmentConfig";
import LoreOpsProfileModel from "../base/schemas/LoreOpsProfile";

const LORE_OPS_DEPARTMENT = "Department of Entertainment";
const LORE_OPS_SUBDEPARTMENT = "Sub-Department of Lore/Operations";

/**
 * @description Retrieves lore ops role ids for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getLoreOpsRoleIds(config: IConfig): string[] {
  const ids = new Set<string>();
  const subDept = resolveSubDepartmentInfo(config, LORE_OPS_DEPARTMENT, LORE_OPS_SUBDEPARTMENT);
  if (subDept?.roleId) ids.add(String(subDept.roleId));

  for (const roleId of getRankRoleIdsForContext(config, LORE_OPS_DEPARTMENT, LORE_OPS_SUBDEPARTMENT)) {
    if (roleId) ids.add(String(roleId));
  }

  return [...ids];
}

/**
 * @description Retrieves lore ops emails for shared utility behavior.
 * @param discordIds - Input discord ids required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
export async function getLoreOpsEmails(discordIds: string[]): Promise<string[]> {
  const uniqueIds = [...new Set(discordIds.filter(Boolean))];
  if (!uniqueIds.length) return [];

  const profiles = await LoreOpsProfileModel.find(
    { discordId: { $in: uniqueIds } },
    { emails: 1 },
  ).lean();

  const emails = profiles.flatMap((profile) => profile.emails ?? []);
  return [...new Set(emails.filter(Boolean))];
}
