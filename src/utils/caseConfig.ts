/**
 * @file src/utils/caseConfig.ts
 * @description Provides reusable case config utilities that centralize shared helper behavior used throughout TF-A features.
 */
import IConfig from "../base/interfaces/IConfig";
import { resolveDepartmentRankConfig, resolveDepartmentRankRoleId } from "./departmentConfig";

export type CaseType = "External" | "Foreign";

const INVESTIGATION_DEPARTMENT = "Department of Investigation";
const SUB_EXTERNAL = "Sub-Department of External Affairs";
const SUB_FOREIGN = "Sub-Department of Foreign Affairs";

/**
 * @description Retrieves case review channel id for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getCaseReviewChannelId(config: IConfig): string | null {
  return config.caseSystem?.reviewChannelId ?? null;
}

/**
 * @description Retrieves case forum channel id for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @param type - Input type required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getCaseForumChannelId(config: IConfig, type: CaseType): string | null {
  if (type === "External") return config.caseSystem?.externalForumChannelId ?? null;
  return config.caseSystem?.foreignForumChannelId ?? null;
}

/**
 * @description Retrieves case log channel id for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getCaseLogChannelId(config: IConfig): string | null {
  return config.caseSystem?.logChannelId ?? null;
}

/**
 * @description Retrieves case tag ids for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getCaseTagIds(config: IConfig): {
  completed?: string;
  underCase?: string;
  halted?: string;
  reported?: string;
} {
  return config.caseSystem?.tagIds ?? {};
}

/**
 * @description Retrieves case manager role ids for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getCaseManagerRoleIds(config: IConfig): string[] {
  const ids = new Set<string>();
  const deptRanks = resolveDepartmentRankConfig(config, INVESTIGATION_DEPARTMENT);

  if (deptRanks?.lead) ids.add(String(deptRanks.lead));

  const externalSenior = resolveDepartmentRankRoleId(config, INVESTIGATION_DEPARTMENT, "senior", SUB_EXTERNAL);
  const externalOfficer = resolveDepartmentRankRoleId(config, INVESTIGATION_DEPARTMENT, "officers", SUB_EXTERNAL);
  const foreignSenior = resolveDepartmentRankRoleId(config, INVESTIGATION_DEPARTMENT, "senior", SUB_FOREIGN);
  const foreignOfficer = resolveDepartmentRankRoleId(config, INVESTIGATION_DEPARTMENT, "officers", SUB_FOREIGN);

  if (externalSenior) ids.add(String(externalSenior));
  if (externalOfficer) ids.add(String(externalOfficer));
  if (foreignSenior) ids.add(String(foreignSenior));
  if (foreignOfficer) ids.add(String(foreignOfficer));

  return [...ids];
}

/**
 * @description Retrieves investigator admin role ids for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getInvestigatorAdminRoleIds(config: IConfig): string[] {
  const ids = new Set<string>();
  const deptRanks = resolveDepartmentRankConfig(config, INVESTIGATION_DEPARTMENT);
  if (deptRanks?.lead) ids.add(String(deptRanks.lead));

  const externalSenior = resolveDepartmentRankRoleId(config, INVESTIGATION_DEPARTMENT, "senior", SUB_EXTERNAL);
  const foreignSenior = resolveDepartmentRankRoleId(config, INVESTIGATION_DEPARTMENT, "senior", SUB_FOREIGN);

  if (externalSenior) ids.add(String(externalSenior));
  if (foreignSenior) ids.add(String(foreignSenior));

  return [...ids];
}
