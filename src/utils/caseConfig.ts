import IConfig from "../base/interfaces/IConfig";
import { resolveDepartmentRankConfig, resolveDepartmentRankRoleId } from "./departmentConfig";

export type CaseType = "External" | "Foreign";

const INVESTIGATION_DEPARTMENT = "Department of Investigation";
const SUB_EXTERNAL = "Sub-Department of External Affairs";
const SUB_FOREIGN = "Sub-Department of Foreign Affairs";

export function getCaseReviewChannelId(config: IConfig): string | null {
  return config.caseSystem?.reviewChannelId ?? null;
}

export function getCaseForumChannelId(config: IConfig, type: CaseType): string | null {
  if (type === "External") return config.caseSystem?.externalForumChannelId ?? null;
  return config.caseSystem?.foreignForumChannelId ?? null;
}

export function getCaseLogChannelId(config: IConfig): string | null {
  return config.caseSystem?.logChannelId ?? null;
}

export function getCaseTagIds(config: IConfig): {
  completed?: string;
  underCase?: string;
  halted?: string;
  reported?: string;
} {
  return config.caseSystem?.tagIds ?? {};
}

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
