import { ActionRowBuilder, TextInputBuilder } from "discord.js";

export function buildTextRow(builder: TextInputBuilder) {
  return new ActionRowBuilder<TextInputBuilder>().addComponents(builder);
}

export function sanitizeUsername(value: string): string {
  return value.trim();
}

export function isValidRobloxUsername(value: string): boolean {
  return /^[A-Za-z0-9_]{3,20}$/.test(value);
}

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

export function stripPrefix(name: string): string {
  const withoutBracket = name.replace(/^\[[^\]]+\]\s*/g, "").trim();
  return stripRankToken(withoutBracket);
}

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
