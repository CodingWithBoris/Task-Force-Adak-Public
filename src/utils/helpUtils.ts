/**
 * @file src/utils/helpUtils.ts
 * @description Provides reusable help utils utilities that centralize shared helper behavior used throughout TF-A features.
 */
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
} from "discord.js";
import CustomClient from "../base/classes/CustomClient";
import Command from "../base/classes/Command";

type HelpFilters = {
  category?: string;
  query?: string;
};

type CommandOption = {
  name: string;
  description?: string;
  type?: number;
  options?: CommandOption[];
};

type HelpSubcommand = {
  displayName: string;
  fullName: string;
  description: string;
};

type HelpEntry = {
  name: string;
  description: string;
  subcommands: HelpSubcommand[];
  category?: string;
};

const HELP_PAGE_SIZE = 6;
const HELP_SESSION_TTL_MS = 15 * 60 * 1000;
const helpSessions = new Map<string, { userId: string; filters: HelpFilters; expiresAt: number }>();

/**
 * @description Handles options for shared utility behavior.
 * @param options - Input options required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeOptions(options: unknown): CommandOption[] {
  return Array.isArray(options) ? (options as CommandOption[]) : [];
}

/**
 * @description Handles subcommands for shared utility behavior.
 * @param commandName - Input command name required to run this routine.
 * @param options - Input options required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function extractSubcommands(commandName: string, options: CommandOption[]): HelpSubcommand[] {
  const subcommands: HelpSubcommand[] = [];

  for (const option of options) {
    if (option.type === ApplicationCommandOptionType.Subcommand) {
      const description = option.description ?? "No description provided.";
      subcommands.push({
        displayName: option.name,
        fullName: `${commandName} ${option.name}`,
        description,
      });
      continue;
    }

    if (option.type === ApplicationCommandOptionType.SubcommandGroup && option.options) {
      for (const nested of option.options) {
        if (nested.type !== ApplicationCommandOptionType.Subcommand) continue;
        const description = nested.description ?? "No description provided.";
        const displayName = `${option.name} ${nested.name}`;
        subcommands.push({
          displayName,
          fullName: `${commandName} ${displayName}`,
          description,
        });
      }
    }
  }

  return subcommands;
}

/**
 * @description Builds help entries for shared utility behavior.
 * @param client - Input client required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildHelpEntries(client: CustomClient): HelpEntry[] {
  const commands = Array.from(client.commands.values()).sort((a: Command, b: Command) =>
    a.name.localeCompare(b.name)
  );

  const entries = new Map<string, HelpEntry>();

  for (const command of commands) {
    const description = command.description || "No description provided.";
    const options = normalizeOptions(command.options);
    const subcommands = extractSubcommands(command.name, options);
    entries.set(command.name, {
      name: command.name,
      description,
      subcommands,
      category: command.category,
    });
  }

  for (const subcommand of client.subCommands.values()) {
    const [parent, child] = subcommand.name.split(".", 2);
    if (!parent || !child) continue;

    let entry = entries.get(parent);
    if (!entry) {
      entry = {
        name: parent,
        description: "No description provided.",
        subcommands: [],
        category: undefined,
      };
      entries.set(parent, entry);
    }

    if (!entry.subcommands.some((existing) => existing.displayName === child)) {
      entry.subcommands.push({
        displayName: child,
        fullName: `${parent} ${child}`,
        description: "No description provided.",
      });
    }
  }

  return Array.from(entries.values()).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * @description Formats entry for shared utility behavior.
 * @param entry - Input entry required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatEntry(entry: HelpEntry): string[] {
  const lines: string[] = [];
  lines.push(`/${entry.name} - ${entry.description}`);
  for (const subcommand of entry.subcommands) {
    lines.push(`  - /${subcommand.fullName}: ${subcommand.description}`);
  }
  return lines;
}

/**
 * @description Handles filters for shared utility behavior.
 * @param filters - Input filters required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeFilters(filters: HelpFilters): { category?: string; query?: string; rawQuery?: string } {
  const category = filters.category?.trim();
  const normalizedCategory = category && category.toLowerCase() !== "all" ? category : undefined;
  const rawQuery = filters.query?.trim();
  const query = rawQuery ? rawQuery.toLowerCase() : undefined;
  return { category: normalizedCategory, query, rawQuery };
}

/**
 * @description Applies filters for shared utility behavior.
 * @param entries - Input entries required to apply the requested change.
 * @param filters - Input filters required to apply the requested change.
 * @returns Returns the computed result for this routine.
 */
function applyFilters(entries: HelpEntry[], filters: HelpFilters): HelpEntry[] {
  const { category, query } = normalizeFilters(filters);
  let result = entries;

  if (category) {
    result = result.filter((entry) => entry.category?.toLowerCase() === category.toLowerCase());
  }

  if (!query) return result;

  return result
    .map((entry) => {
      const nameMatch = entry.name.toLowerCase().includes(query);
      const descMatch = entry.description.toLowerCase().includes(query);
      const subMatches = entry.subcommands.filter((sub) => {
        return (
          sub.displayName.toLowerCase().includes(query) ||
          sub.fullName.toLowerCase().includes(query) ||
          sub.description.toLowerCase().includes(query)
        );
      });

      if (nameMatch || descMatch) {
        return entry;
      }

      if (subMatches.length) {
        return { ...entry, subcommands: subMatches };
      }

      return null;
    })
    .filter((entry): entry is HelpEntry => Boolean(entry));
}

/**
 * @description Builds filter summary for shared utility behavior.
 * @param filters - Input filters required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildFilterSummary(filters: HelpFilters): string | null {
  const normalized = normalizeFilters(filters);
  const parts: string[] = [];
  if (normalized.category) parts.push(`Category: ${normalized.category}`);
  if (normalized.rawQuery) parts.push(`Search: "${normalized.rawQuery}"`);
  return parts.length ? parts.join(" | ") : null;
}

/**
 * @description Handles expired sessions for shared utility behavior.
 * @returns Completes after applying side effects for this routine.
 */
function purgeExpiredSessions(): void {
  const now = Date.now();
  for (const [key, session] of helpSessions.entries()) {
    if (session.expiresAt <= now) {
      helpSessions.delete(key);
    }
  }
}

/**
 * @description Creates help session for shared utility behavior.
 * @param userId - Input user id required to create the required output.
 * @param filters - Input filters required to create the required output.
 * @returns Returns the computed result for this routine.
 */
export function createHelpSession(userId: string, filters: HelpFilters): string {
  purgeExpiredSessions();
  const sessionId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  helpSessions.set(sessionId, {
    userId,
    filters,
    expiresAt: Date.now() + HELP_SESSION_TTL_MS,
  });
  return sessionId;
}

/**
 * @description Retrieves help session filters for shared utility behavior.
 * @param userId - Input user id required to retrieve the required data.
 * @param sessionId - Input session id required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getHelpSessionFilters(userId: string, sessionId: string): HelpFilters | null {
  purgeExpiredSessions();
  const session = helpSessions.get(sessionId);
  if (!session) return null;
  if (session.userId !== userId) return null;
  if (session.expiresAt <= Date.now()) {
    helpSessions.delete(sessionId);
    return null;
  }
  return session.filters;
}

/**
 * @description Builds help page for shared utility behavior.
 * @param client - Input client required to build the required output.
 * @param pageIndex - Input page index required to build the required output.
 * @param userId - Input user id required to build the required output.
 * @param sessionId - Input session id required to build the required output.
 * @param filters - Input filters required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildHelpPage(
  client: CustomClient,
  pageIndex: number,
  userId: string,
  sessionId: string,
  filters: HelpFilters
): { embed: EmbedBuilder; components: ActionRowBuilder<ButtonBuilder>[]; totalPages: number } {
  const entries = applyFilters(buildHelpEntries(client), filters);
  const totalPages = Math.max(1, Math.ceil(entries.length / HELP_PAGE_SIZE));
  const safeIndex = Math.min(Math.max(pageIndex, 0), totalPages - 1);

  const start = safeIndex * HELP_PAGE_SIZE;
  const pageEntries = entries.slice(start, start + HELP_PAGE_SIZE);
  const lines = pageEntries.flatMap(formatEntry);
  const filterSummary = buildFilterSummary(filters);
  if (filterSummary) {
    lines.unshift(`**Filters:** ${filterSummary}`, "");
  }

  const embed = new EmbedBuilder()
    .setTitle("Help")
    .setDescription(lines.join("\n") || "No commands available.")
    .setFooter({
      text: `Page ${safeIndex + 1}/${totalPages} | Use buttons below to navigate.`,
    })
    .setColor(0x2b2d31);

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`help_nav:${userId}:${sessionId}:${safeIndex}:prev`)
      .setLabel("Prev")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safeIndex === 0),
    new ButtonBuilder()
      .setCustomId(`help_nav:${userId}:${sessionId}:${safeIndex}:next`)
      .setLabel("Next")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safeIndex >= totalPages - 1)
  );

  return { embed, components: [row], totalPages };
}
