import { AutocompleteInteraction } from "discord.js";
import IConfig from "../base/interfaces/IConfig";
import CustomClient from "../base/classes/CustomClient";

export type WarningType = "server" | "event";

export function normalizeWarningType(value?: string | null): WarningType {
  if (!value) return "server";
  const lowered = value.toLowerCase();
  return lowered.startsWith("event") ? "event" : "server";
}

export function getWarningReasons(config: IConfig, type: WarningType): string[] {
  if (type === "event") {
    return config.warningReasonsEvent ?? [];
  }
  return config.warningReasonsServer ?? config.warningReasons ?? [];
}

export function isValidReason(config: IConfig, type: WarningType, reason: string): boolean {
  const list = getWarningReasons(config, type);
  return list.includes(reason);
}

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
