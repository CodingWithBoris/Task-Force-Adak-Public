/**
 * @file src/utils/moderationReasons.ts
 * @description Provides reusable moderation reasons utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { AutocompleteInteraction } from "discord.js";
import IConfig from "../base/interfaces/IConfig";
import CustomClient from "../base/classes/CustomClient";

export type WarningType = "server" | "event" | "officer";

/**
 * @description Handles warning type for shared utility behavior.
 * @param value - Input value required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function normalizeWarningType(value?: string | null): WarningType {
  if (!value) return "server";
  const lowered = value.toLowerCase();
  if (lowered.startsWith("event")) return "event";
  if (lowered.startsWith("officer")) return "officer";
  return "server";
}

/**
 * @description Retrieves warning reasons for shared utility behavior.
 * @param config - Input config required to retrieve the required data.
 * @param type - Input type required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getWarningReasons(config: IConfig, type: WarningType): string[] {
  if (type === "event") {
    return config.warningReasonsEvent ?? [];
  }
  if (type === "officer") {
    return config.warningReasonsOfficer ?? [];
  }
  return config.warningReasonsServer ?? config.warningReasons ?? [];
}

/**
 * @description Checks whether valid reason meets expected conditions for shared utility behavior.
 * @param config - Input config required to evaluate the current condition.
 * @param type - Input type required to evaluate the current condition.
 * @param reason - Input reason required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
export function isValidReason(config: IConfig, type: WarningType, reason: string): boolean {
  const list = getWarningReasons(config, type);
  return list.includes(reason);
}

/**
 * @description Handles reason autocomplete for shared utility behavior.
 * @param interaction - Input interaction required to run this routine.
 * @param type - Input type required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function respondReasonAutocomplete(
  interaction: AutocompleteInteraction,
  type: WarningType,
): Promise<void> {
  const focused = interaction.options.getFocused(true);
  if (focused.name !== "reason") {
    await interaction.respond([]);
    return;
  }

  const client = interaction.client as CustomClient;
  const list = getWarningReasons(client.config as IConfig, type);
  const query = focused.value.toLowerCase();
  const filtered = list
    .filter((item) => item.toLowerCase().includes(query))
    .slice(0, 25)
    .map((item) => ({ name: item, value: item }));

  await interaction.respond(filtered);
}
