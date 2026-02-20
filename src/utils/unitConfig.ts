/**
 * @file src/utils/unitConfig.ts
 * @description Provides reusable unit config utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { ApplicationCommandOptionChoiceData } from "discord.js";
import IConfig from "../base/interfaces/IConfig";

export const DEFAULT_PLATOON_NAME = "Unassigned";

export type CompanyInfo = {
  key: string;
  label: string;
  roleId: string;
};

export type PlatoonInfo = {
  company: string;
  name: string;
  roleId: string;
};

const COMPANY_ALIASES: Record<string, string> = {
  diamond: "diamond",
  diamonds: "diamond",
  spade: "spades",
  spades: "spades",
  club: "clubs",
  clubs: "clubs",
  heart: "hearts",
  hearts: "hearts",
  reserve: "reserves",
  reserves: "reserves",
};

/**
 * @description Handles label for shared utility behavior.
 * @param input - Input input required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeLabel(input?: string | null): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  return trimmed.toLowerCase();
}

/**
 * @description Handles company key for shared utility behavior.
 * @param input - Input input required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function normalizeCompanyKey(input?: string | null): string | null {
  const normalized = normalizeLabel(input);
  if (!normalized) return null;
  return COMPANY_ALIASES[normalized] ?? normalized;
}

/**
 * @description Retrieves company entries for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getCompanyEntries(config: IConfig): Array<[string, string]> {
  const map = config.companies ?? config.Companies ?? {};
  return Object.entries(map).map(([name, roleId]) => [name, String(roleId)]);
}

/**
 * @description Builds company map for shared utility behavior.
 * @param config - Input config required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildCompanyMap(config: IConfig): Record<string, CompanyInfo> {
  const map: Record<string, CompanyInfo> = {};
  for (const [label, roleId] of getCompanyEntries(config)) {
    const key = normalizeCompanyKey(label);
    if (!key) continue;
    map[key] = { key, label, roleId };
  }
  return map;
}

/**
 * @description Builds company choices for shared utility behavior.
 * @param config - Input config required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildCompanyChoices(config: IConfig): ApplicationCommandOptionChoiceData<string>[] {
  const map = buildCompanyMap(config);
  const choices = Object.values(map).map(({ label }) => ({ name: label, value: label }));
  if (choices.length === 0) {
    return ["Spades", "Clubs", "Diamond", "Hearts"].map((name) => ({
      name,
      value: name,
    }));
  }
  return choices;
}

/**
 * @description Resolves company info for shared utility behavior.
 * @param config - Input config required to resolve runtime values.
 * @param input - Input input required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
export function resolveCompanyInfo(config: IConfig, input?: string | null): CompanyInfo | null {
  const key = normalizeCompanyKey(input);
  if (!key) return null;
  const map = buildCompanyMap(config);
  return map[key] ?? null;
}

/**
 * @description Resolves platoon company key for shared utility behavior.
 * @param platoons - Input platoons required to resolve runtime values.
 * @param companyLabel - Input company label required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolvePlatoonCompanyKey(
  platoons: Record<string, Record<string, string>>,
  companyLabel: string
): string | null {
  const target = normalizeCompanyKey(companyLabel) ?? normalizeLabel(companyLabel);
  if (!target) return null;
  for (const key of Object.keys(platoons)) {
    const normalizedKey = normalizeCompanyKey(key) ?? normalizeLabel(key);
    if (normalizedKey && normalizedKey === target) {
      return key;
    }
  }
  return null;
}

/**
 * @description Retrieves platoon map for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getPlatoonMap(config: IConfig): Record<string, Record<string, string>> {
  return config.platoons ?? {};
}

/**
 * @description Builds platoon choices for shared utility behavior.
 * @param config - Input config required to build the required output.
 * @param companyLabel - Input company label required to build the required output.
 * @param includeDefaultIfEmpty - Input include default if empty required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildPlatoonChoices(
  config: IConfig,
  companyLabel?: string | null,
  includeDefaultIfEmpty?: boolean
): ApplicationCommandOptionChoiceData<string>[] {
  const platoons = getPlatoonMap(config);
  if (!companyLabel) {
    const all: ApplicationCommandOptionChoiceData<string>[] = [];
    for (const [company, list] of Object.entries(platoons)) {
      for (const platoon of Object.keys(list)) {
        all.push({ name: `${company} - ${platoon}`, value: platoon });
      }
    }
    return all;
  }

  const key = resolvePlatoonCompanyKey(platoons, companyLabel);
  if (!key) {
    return includeDefaultIfEmpty ? [{ name: DEFAULT_PLATOON_NAME, value: DEFAULT_PLATOON_NAME }] : [];
  }
  const entries = Object.keys(platoons[key]).map((platoon) => ({ name: platoon, value: platoon }));
  if (entries.length === 0 && includeDefaultIfEmpty) {
    return [{ name: DEFAULT_PLATOON_NAME, value: DEFAULT_PLATOON_NAME }];
  }
  return entries;
}

/**
 * @description Resolves platoon info for shared utility behavior.
 * @param config - Input config required to resolve runtime values.
 * @param companyLabel - Input company label required to resolve runtime values.
 * @param platoonLabel - Input platoon label required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
export function resolvePlatoonInfo(
  config: IConfig,
  companyLabel: string,
  platoonLabel: string
): PlatoonInfo | null {
  const platoons = getPlatoonMap(config);
  const companyKey = resolvePlatoonCompanyKey(platoons, companyLabel);
  if (!companyKey) return null;

  const platoonKey = normalizeLabel(platoonLabel);
  if (!platoonKey) return null;

  const companyPlatoons = platoons[companyKey] ?? {};
  for (const [name, roleId] of Object.entries(companyPlatoons)) {
    if (normalizeLabel(name) === platoonKey) {
      return { company: companyKey, name, roleId: String(roleId) };
    }
  }

  return null;
}

/**
 * @description Retrieves all platoon role ids for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getAllPlatoonRoleIds(config: IConfig): string[] {
  const platoons = getPlatoonMap(config);
  const ids: string[] = [];
  for (const list of Object.values(platoons)) {
    for (const roleId of Object.values(list)) {
      ids.push(String(roleId));
    }
  }
  return ids;
}

/**
 * @description Retrieves platoon role ids for company for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @param companyLabel - Input company label required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getPlatoonRoleIdsForCompany(config: IConfig, companyLabel: string): string[] {
  const platoons = getPlatoonMap(config);
  const companyKey = resolvePlatoonCompanyKey(platoons, companyLabel);
  if (!companyKey) return [];
  return Object.values(platoons[companyKey] ?? {}).map((roleId) => String(roleId));
}
