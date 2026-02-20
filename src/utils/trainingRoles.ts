/**
 * @file src/utils/trainingRoles.ts
 * @description Provides reusable training roles utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { ApplicationCommandOptionChoiceData } from "discord.js";
import IConfig from "../base/interfaces/IConfig";

/**
 * @description Retrieves training roles for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getTrainingRoles(config: IConfig): Record<string, string> {
  return config.trainingRoles ?? {};
}

/**
 * @description Builds training role choices for shared utility behavior.
 * @param config - Input config required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildTrainingRoleChoices(
  config: IConfig
): ApplicationCommandOptionChoiceData<string>[] {
  const roles = getTrainingRoles(config);
  return Object.keys(roles).map((name) => ({ name, value: name }));
}

/**
 * @description Resolves training role id for shared utility behavior.
 * @param config - Input config required to resolve runtime values.
 * @param label - Input label required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
export function resolveTrainingRoleId(config: IConfig, label: string): string | null {
  const roles = getTrainingRoles(config);
  const target = label.trim().toLowerCase();
  for (const [name, roleId] of Object.entries(roles)) {
    if (name.trim().toLowerCase() === target) {
      return String(roleId).trim();
    }
  }
  return null;
}

/**
 * @description Handles bct role id for shared utility behavior.
 * @param config - Input config required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function findBctRoleId(config: IConfig): string | null {
  const roles = getTrainingRoles(config);
  const candidates = Object.entries(roles);
  const exact = candidates.find(([name]) => name.trim().toLowerCase() === "basic combat training");
  if (exact) return String(exact[1]).trim();

  const byBct = candidates.find(([name]) => name.toLowerCase().includes("bct"));
  if (byBct) return String(byBct[1]).trim();

  return null;
}
