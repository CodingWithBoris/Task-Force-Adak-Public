import { ApplicationCommandOptionChoiceData } from "discord.js";
import IConfig from "../base/interfaces/IConfig";

export function getTrainingRoles(config: IConfig): Record<string, string> {
  return config.trainingRoles ?? {};
}

export function buildTrainingRoleChoices(
  config: IConfig
): ApplicationCommandOptionChoiceData<string>[] {
  const roles = getTrainingRoles(config);
  return Object.keys(roles).map((name) => ({ name, value: name }));
}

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

export function findBctRoleId(config: IConfig): string | null {
  const roles = getTrainingRoles(config);
  const candidates = Object.entries(roles);
  const exact = candidates.find(([name]) => name.trim().toLowerCase() === "basic combat training");
  if (exact) return String(exact[1]).trim();

  const byBct = candidates.find(([name]) => name.toLowerCase().includes("bct"));
  if (byBct) return String(byBct[1]).trim();

  return null;
}
