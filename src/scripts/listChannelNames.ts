/**
 * @file src/scripts/listChannelNames.ts
 * @description Provides the list channel names maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import { ChannelType, Client, GatewayIntentBits } from "discord.js";
import IConfig from "../base/interfaces/IConfig";
import logger from "../utils/logger";
import { loadConfig } from "../utils/configLoader";

type ArgMap = Record<string, string | boolean | undefined>;
type FormatKind = "lines" | "csv" | "json";

const config: IConfig = loadConfig();

/**
 * @description Parses args for maintenance script execution.
 * @returns Returns the computed result for this routine.
 */
function parseArgs(): ArgMap {
  const args: ArgMap = {};
  const parts = process.argv.slice(2);
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part.startsWith("--")) continue;
    const key = part.replace(/^--+/, "");
    const next = parts[i + 1];
    if (next && !next.startsWith("--")) {
      args[key] = next;
      i++;
    } else {
      args[key] = true;
    }
  }
  return args;
}

/**
 * @description Handles for ready for maintenance script execution.
 * @param client - Input client required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
async function waitForReady(client: Client): Promise<void> {
  if (client.isReady()) return;
  await new Promise<void>((resolve) => {
    client.once("ready", () => resolve());
  });
}

/**
 * @description Handles sorted list for maintenance script execution.
 * @param set - Input set required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function toSortedList(set: Set<string>): string[] {
  return [...set].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
}

/**
 * @description Renders list for maintenance script execution.
 * @param items - Input items required to render output content.
 * @param format - Input format required to render output content.
 * @param label - Input label required to render output content.
 * @returns Returns the computed result for this routine.
 */
function renderList(items: string[], format: FormatKind, label?: string): string {
  if (format === "json") {
    return label
      ? `${label}=${JSON.stringify(items, null, 2)}`
      : JSON.stringify(items, null, 2);
  }
  if (format === "csv") {
    const csv = items.join(", ");
    return label ? `${label}: ${csv}` : csv;
  }
  const lines = items.join("\n");
  return label ? `${label}:\n${lines}` : lines;
}

/**
 * @description Retrieves channel kind label for maintenance script execution.
 * @param type - Input type required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getChannelKindLabel(type: ChannelType): string {
  switch (type) {
    case ChannelType.GuildText:
      return "text";
    case ChannelType.GuildVoice:
      return "voice";
    case ChannelType.GuildStageVoice:
      return "stage";
    case ChannelType.GuildAnnouncement:
      return "announcement";
    case ChannelType.GuildForum:
      return "forum";
    default:
      return "other";
  }
}

/**
 * @description Handles logic for maintenance script execution.
 * @returns Completes after applying side effects for this routine.
 */
async function main(): Promise<void> {
  const args = parseArgs();
  const guildId = typeof args.guild === "string" ? args.guild : config.guildId;
  const token =
    typeof args.token === "string"
      ? args.token
      : process.env.DISCORD_TOKEN ?? config.token;
  const includeThreads = Boolean(args["include-threads"] || args.includeThreads);
  const groupByCategory = Boolean(args.grouped || args["by-category"] || args["group-by-category"]);
  const format = (typeof args.format === "string" ? args.format : "lines") as FormatKind;

  if (!token) {
    throw new Error("Missing bot token. Provide --token or set DISCORD_TOKEN.");
  }

  if (!guildId) {
    throw new Error("Missing guild id. Provide --guild or set guildId in data/config.json.");
  }

  if (!["lines", "csv", "json"].includes(format)) {
    throw new Error('Invalid format. Use --format "lines", "csv", or "json".');
  }

  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  await client.login(token);
  await waitForReady(client);

  try {
    const guild = await client.guilds.fetch(guildId);
    const channels = await guild.channels.fetch();

    if (groupByCategory) {
      const categoryNameById = new Map<string, string>();
      for (const channel of channels.values()) {
        if (!channel) continue;
        if (channel.type === ChannelType.GuildCategory) {
          categoryNameById.set(channel.id, channel.name);
        }
      }

      const grouped = new Map<string, Set<string>>();
      const uncategorizedKey = "Uncategorized";

      for (const channel of channels.values()) {
        if (!channel) continue;
        if (!includeThreads && channel.isThread()) continue;
        if (channel.type === ChannelType.GuildCategory) continue;

        const parentId = channel.parentId ?? "";
        const categoryName = categoryNameById.get(parentId) ?? uncategorizedKey;
        if (!grouped.has(categoryName)) grouped.set(categoryName, new Set<string>());
        const kind = getChannelKindLabel(channel.type);
        grouped.get(categoryName)?.add(`${channel.name} (${kind})`);
      }

      const categoryNames = toSortedList(new Set(grouped.keys()));
      if (format === "json") {
        const payload: Record<string, string[]> = {};
        for (const name of categoryNames) {
          payload[name] = toSortedList(grouped.get(name) ?? new Set());
        }
        logger.info(JSON.stringify(payload, null, 2));
        return;
      }

      const blocks: string[] = [];
      for (const name of categoryNames) {
        const items = toSortedList(grouped.get(name) ?? new Set());
        blocks.push(renderList(items, format, name));
      }
      logger.info(blocks.join("\n\n"));
      return;
    }

    const channelNames = new Set<string>();
    const categoryNames = new Set<string>();

    for (const channel of channels.values()) {
      if (!channel) continue;
      if (!includeThreads && channel.isThread()) continue;
      if (channel.type === ChannelType.GuildCategory) {
        categoryNames.add(channel.name);
        continue;
      }
      const kind = getChannelKindLabel(channel.type);
      channelNames.add(`${channel.name} (${kind})`);
    }

    const channelList = toSortedList(channelNames);
    const categoryList = toSortedList(categoryNames);
    const combinedList = toSortedList(new Set([...categoryList, ...channelList]));

    if (format === "json") {
      logger.info(JSON.stringify(combinedList, null, 2));
      return;
    }

    logger.info(renderList(combinedList, format));
  } finally {
    client.destroy();
  }
}

main().catch((err) => {
  logger.error("[listChannelNames] Failed", err);
  process.exit(1);
});
