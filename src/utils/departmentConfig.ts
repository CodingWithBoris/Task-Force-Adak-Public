import { ApplicationCommandOptionChoiceData } from "discord.js";
import IConfig from "../base/interfaces/IConfig";

export type DepartmentInfo = {
  key: string;
  label: string;
  roleId: string;
};

export type SubDepartmentInfo = {
  department: string;
  name: string;
  roleId: string;
};

export type DepartmentRankKey = "lead" | "senior" | "officers" | "junior";

export type DepartmentRankConfig = {
  lead?: string;
  senior?: string;
  officers?: string;
  junior?: string;
  subDepartments?: Record<
    string,
    {
      senior?: string;
      officers?: string;
      junior?: string;
    }
  >;
};

const RANK_ALIASES: Record<string, DepartmentRankKey> = {
  lead: "lead",
  leader: "lead",
  senior: "senior",
  sr: "senior",
  officers: "officers",
  officer: "officers",
  ofc: "officers",
  junior: "junior",
  jr: "junior",
};

export const DEPARTMENT_RANK_CHOICES: ApplicationCommandOptionChoiceData<string>[] = [
  { name: "Lead", value: "lead" },
  { name: "Senior", value: "senior" },
  { name: "Officers", value: "officers" },
  { name: "Junior", value: "junior" },
];

const SUBDEPT_RANK_ORDER: DepartmentRankKey[] = ["junior", "officers", "senior"];
const DEPT_RANK_ORDER: DepartmentRankKey[] = ["junior", "officers", "senior", "lead"];

function normalizeLabel(input?: string | null): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  return trimmed.toLowerCase().replace(/\s+/g, " ");
}

function resolveKey(map: Record<string, unknown>, input?: string | null): string | null {
  const normalized = normalizeLabel(input);
  if (!normalized) return null;
  for (const key of Object.keys(map)) {
    if (normalizeLabel(key) === normalized) return key;
  }
  return null;
}

function getDepartmentMap(config: IConfig): Record<string, string> {
  return (config.departments ?? (config as any).Departments ?? {}) as Record<string, string>;
}

function getSubDepartmentMap(config: IConfig): Record<string, Record<string, string>> {
  return (config.subDepartments ?? (config as any).SubDepartments ?? {}) as Record<
    string,
    Record<string, string>
  >;
}

function getDepartmentRankMap(config: IConfig): Record<string, DepartmentRankConfig> {
  return (config.departmentRanks ?? {}) as Record<string, DepartmentRankConfig>;
}

export function collectDepartmentRoleIds(config: IConfig): string[] {
  const ids = new Set<string>();
  for (const roleId of Object.values(getDepartmentMap(config))) {
    if (roleId) ids.add(String(roleId));
  }
  for (const list of Object.values(getSubDepartmentMap(config))) {
    for (const roleId of Object.values(list)) {
      if (roleId) ids.add(String(roleId));
    }
  }
  return [...ids];
}

export function buildDepartmentMap(config: IConfig): Record<string, DepartmentInfo> {
  const map: Record<string, DepartmentInfo> = {};
  for (const [label, roleId] of Object.entries(getDepartmentMap(config))) {
    const key = normalizeLabel(label);
    if (!key) continue;
    map[key] = { key, label, roleId: String(roleId) };
  }
  return map;
}

export function buildDepartmentChoices(config: IConfig): ApplicationCommandOptionChoiceData<string>[] {
  const map = buildDepartmentMap(config);
  return Object.values(map).map((dept) => ({ name: dept.label, value: dept.label }));
}

export function resolveDepartmentInfo(config: IConfig, input?: string | null): DepartmentInfo | null {
  const key = normalizeLabel(input);
  if (!key) return null;
  const map = buildDepartmentMap(config);
  return map[key] ?? null;
}

function resolveDepartmentKeyForSubMap(
  subDepartments: Record<string, Record<string, string>>,
  departmentLabel: string
): string | null {
  return resolveKey(subDepartments, departmentLabel);
}

export function buildSubDepartmentChoices(
  config: IConfig,
  departmentLabel?: string | null
): ApplicationCommandOptionChoiceData<string>[] {
  const subMap = getSubDepartmentMap(config);
  if (!departmentLabel) {
    const all: ApplicationCommandOptionChoiceData<string>[] = [];
    for (const [dept, list] of Object.entries(subMap)) {
      for (const sub of Object.keys(list)) {
        all.push({ name: `${dept} - ${sub}`, value: sub });
      }
    }
    return all;
  }

  const key = resolveDepartmentKeyForSubMap(subMap, departmentLabel);
  if (!key) return [];
  return Object.keys(subMap[key]).map((sub) => ({ name: sub, value: sub }));
}

export function resolveSubDepartmentInfo(
  config: IConfig,
  departmentLabel: string,
  subDepartmentLabel: string
): SubDepartmentInfo | null {
  const subMap = getSubDepartmentMap(config);
  const departmentKey = resolveDepartmentKeyForSubMap(subMap, departmentLabel);
  if (!departmentKey) return null;

  const subKey = resolveKey(subMap[departmentKey], subDepartmentLabel);
  if (!subKey) return null;
  return {
    department: departmentKey,
    name: subKey,
    roleId: String(subMap[departmentKey][subKey]),
  };
}

export function hasSubDepartments(config: IConfig, departmentLabel: string): boolean {
  const subMap = getSubDepartmentMap(config);
  const deptKey = resolveDepartmentKeyForSubMap(subMap, departmentLabel);
  if (!deptKey) return false;
  return Object.keys(subMap[deptKey] ?? {}).length > 0;
}

export function normalizeDepartmentRank(input?: string | null): DepartmentRankKey | null {
  const normalized = normalizeLabel(input);
  if (!normalized) return null;
  return RANK_ALIASES[normalized] ?? null;
}

export function formatDepartmentRank(rank: DepartmentRankKey): string {
  switch (rank) {
    case "lead":
      return "Lead";
    case "senior":
      return "Senior";
    case "officers":
      return "Officers";
    case "junior":
      return "Junior";
    default:
      return rank;
  }
}

export function resolveDepartmentRankConfig(
  config: IConfig,
  departmentLabel: string
): DepartmentRankConfig | null {
  const rankMap = getDepartmentRankMap(config);
  const key = resolveKey(rankMap, departmentLabel);
  if (!key) return null;
  return rankMap[key] ?? null;
}

export function resolveDepartmentRankRoleId(
  config: IConfig,
  departmentLabel: string,
  rank: DepartmentRankKey,
  subDepartmentLabel?: string | null
): string | null {
  const rankConfig = resolveDepartmentRankConfig(config, departmentLabel);
  if (!rankConfig) return null;

  if (subDepartmentLabel) {
    const subMap = rankConfig.subDepartments ?? {};
    const subKey = resolveKey(subMap, subDepartmentLabel);
    if (!subKey) return null;
    const roleId = (subMap[subKey] as any)?.[rank];
    return roleId ? String(roleId) : null;
  }

  const roleId = (rankConfig as any)[rank];
  return roleId ? String(roleId) : null;
}

export function getRankRoleIdsForContext(
  config: IConfig,
  departmentLabel: string,
  subDepartmentLabel?: string | null
): string[] {
  const rankConfig = resolveDepartmentRankConfig(config, departmentLabel);
  if (!rankConfig) return [];

  if (subDepartmentLabel) {
    const subMap = rankConfig.subDepartments ?? {};
    const subKey = resolveKey(subMap, subDepartmentLabel);
    if (!subKey) return [];
    return Object.values(subMap[subKey] ?? {}).map((id) => String(id));
  }

  const ids: string[] = [];
  for (const key of ["lead", "senior", "officers", "junior"] as DepartmentRankKey[]) {
    const id = (rankConfig as any)[key];
    if (id) ids.push(String(id));
  }
  return ids;
}

export function getRankOrderForContext(
  config: IConfig,
  departmentLabel: string,
  subDepartmentLabel?: string | null
): DepartmentRankKey[] {
  const order = subDepartmentLabel ? SUBDEPT_RANK_ORDER : DEPT_RANK_ORDER;
  return order.filter((rank) =>
    Boolean(resolveDepartmentRankRoleId(config, departmentLabel, rank, subDepartmentLabel))
  );
}
