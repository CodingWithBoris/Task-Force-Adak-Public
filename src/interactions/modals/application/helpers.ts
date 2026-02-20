/**
 * @file src/interactions/modals/application/helpers.ts
 * @description Defines interaction handling for helpers, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { ActionRowBuilder, TextInputBuilder } from "discord.js";

/**
 * @description Builds text row for interaction handling.
 * @param builder - Input builder required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildTextRow(builder: TextInputBuilder) {
  return new ActionRowBuilder<TextInputBuilder>().addComponents(builder);
}

/**
 * @description Handles username for interaction handling.
 * @param value - Input value required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function sanitizeUsername(value: string): string {
  return value.trim();
}

/**
 * @description Checks whether valid roblox username meets expected conditions for interaction handling.
 * @param value - Input value required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
export function isValidRobloxUsername(value: string): boolean {
  return /^[A-Za-z0-9_]{3,20}$/.test(value);
}

/**
 * @description Handles rank token for interaction handling.
 * @param name - Input name required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function stripRankToken(name: string): string {
  const pipeIndex = name.indexOf("|");
  if (pipeIndex !== -1) {
    const remainder = name
      .split("|")
      .slice(1)
      .join("|")
      .trim();
    if (remainder) return remainder;
  }
  return name.replace(/^(?:[A-Z]{1,4}(?:[-\s]?\d{1,2})?)\s+/i, "").trim();
}

/**
 * @description Handles prefix for interaction handling.
 * @param name - Input name required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function stripPrefix(name: string): string {
  const withoutBracket = name.replace(/^\[[^\]]+\]\s*/g, "").trim();
  return stripRankToken(withoutBracket);
}

/**
 * @description Formats block for interaction handling.
 * @param label - Input label required to format outgoing content.
 * @param value - Input value required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
export function formatBlock(label: string, value?: string) {
  if (!value) {
    return `**${label}:** None provided`;
  }
  const quoted = value
    .split(/\r?\n/)
    .map((line) => (line.trim().length ? `> ${line}` : "> "))
    .join("\n");
  return `**${label}:**\n${quoted}`;
}
