/**
 * @file src/scripts/channelHierarchy.ts
 * @description Provides the channel hierarchy maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import {
  ChannelType,
  Client,
  GatewayIntentBits,
  GuildBasedChannel,
  ThreadChannel,
} from "discord.js";
import IConfig from "../base/interfaces/IConfig";
import logger from "../utils/logger";
import { loadConfig } from "../utils/configLoader";

type ArgMap = Record<string, string | boolean | undefined>;
type FormatKind = "lines" | "json";

type ThreadInfo = {
  id: string;
  name: string;
  archived: boolean;
  locked: boolean;
};

type ChannelInfo = {
  id: string;
  name: string;
  type: ChannelType;
  typeLabel: string;
  parentId: string | null;
  position: number;
  threads: ThreadInfo[];
};

type CategoryInfo = {
  id: string;
  name: string;
  position: number;
  channels: ChannelInfo[];
};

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
 * @description Handles sorted by position for maintenance script execution.
 * @param items - Input items required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function toSortedByPosition<T extends { position: number; name: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.position !== b.position) return a.position - b.position;
    return a.name.localeCompare(b.name, "en", { sensitivity: "base" });
  });
}

/**
 * @description Formats thread label for maintenance script execution.
 * @param thread - Input thread required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatThreadLabel(thread: ThreadInfo): string {
  const flags = [thread.archived ? "archived" : null, thread.locked ? "locked" : null]
    .filter(Boolean)
    .join(", ");
  return flags ? `${thread.name} (${thread.id}) [${flags}]` : `${thread.name} (${thread.id})`;
}

/**
 * @description Handles archived threads for maintenance script execution.
 * @param channel - Input channel required to run this routine.
 * @param threadByParent - Input thread by parent required to run this routine.
 * @param seenThreadIds - Input seen thread ids required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
async function collectArchivedThreads(
  channel: GuildBasedChannel,
  threadByParent: Map<string, ThreadInfo[]>,
  seenThreadIds: Set<string>,
): Promise<void> {
  if (!("threads" in channel)) return;
  const manager: any = (channel as any).threads;
  if (!manager) return;

    /**
 * @description Handles threads for maintenance script execution.
 * @param threads - Input threads required to run this routine.
 * @returns Returns the computed result for this routine.
 */
const pushThreads = (threads: ThreadChannel[]) => {
    for (const thread of threads) {
      if (!thread.parentId) continue;
      if (seenThreadIds.has(thread.id)) continue;
      seenThreadIds.add(thread.id);
      const entry: ThreadInfo = {
        id: thread.id,
        name: thread.name,
        archived: Boolean(thread.archived),
        locked: Boolean(thread.locked),
      };
      const list = threadByParent.get(thread.parentId) ?? [];
      list.push(entry);
      threadByParent.set(thread.parentId, list);
    }
  };

  try {
    const archived = await manager.fetchArchived({ limit: 100, type: "public" });
    pushThreads([...archived.threads.values()]);
  } catch {
    // ignore
  }

  try {
    const archived = await manager.fetchArchived({ limit: 100, type: "private" });
    pushThreads([...archived.threads.values()]);
  } catch {
    // ignore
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
  const includeThreads = !(
    args["no-threads"] ||
    args.noThreads ||
    args["noThreads"]
  );
  const includeArchived = Boolean(
    args["include-archived"] || args.includeArchived || args["archived"]
  );
  const format = (typeof args.format === "string" ? args.format : "lines") as FormatKind;

  if (!token) {
    throw new Error("Missing bot token. Provide --token or set DISCORD_TOKEN.");
  }

  if (!guildId) {
    throw new Error("Missing guild id. Provide --guild or set guildId in data/config.json.");
  }

  if (!["lines", "json"].includes(format)) {
    throw new Error('Invalid format. Use --format "lines" or "json".');
  }

  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  await client.login(token);
  await waitForReady(client);

  try {
    const guild = await client.guilds.fetch(guildId);
    const channels = await guild.channels.fetch();

    const categoryById = new Map<string, CategoryInfo>();
    const channelById = new Map<string, ChannelInfo>();
    const threadByParent = new Map<string, ThreadInfo[]>();
    const seenThreadIds = new Set<string>();

    for (const channel of channels.values()) {
      if (!channel) continue;
      if (channel.type === ChannelType.GuildCategory) {
        categoryById.set(channel.id, {
          id: channel.id,
          name: channel.name,
          position: channel.rawPosition ?? 0,
          channels: [],
        });
        continue;
      }
      if (channel.isThread()) continue;

      channelById.set(channel.id, {
        id: channel.id,
        name: channel.name,
        type: channel.type,
        typeLabel: getChannelKindLabel(channel.type),
        parentId: channel.parentId ?? null,
        position: channel.rawPosition ?? 0,
        threads: [],
      });
    }

    if (includeThreads) {
      try {
        const activeThreads = await guild.channels.fetchActiveThreads();
        for (const thread of activeThreads.threads.values()) {
          if (!thread.parentId) continue;
          if (seenThreadIds.has(thread.id)) continue;
          seenThreadIds.add(thread.id);
          const list = threadByParent.get(thread.parentId) ?? [];
          list.push({
            id: thread.id,
            name: thread.name,
            archived: Boolean(thread.archived),
            locked: Boolean(thread.locked),
          });
          threadByParent.set(thread.parentId, list);
        }
      } catch (err) {
        logger.warn("[channelHierarchy] Failed to fetch active threads", err);
      }

      if (includeArchived) {
        for (const channel of channels.values()) {
          if (!channel) continue;
          if (channel.isThread()) continue;
          await collectArchivedThreads(channel, threadByParent, seenThreadIds);
        }
      }
    }

    for (const channel of channelById.values()) {
      const threads = threadByParent.get(channel.id) ?? [];
      channel.threads = threads.sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
      const categoryId = channel.parentId ?? "uncategorized";
      if (categoryId === "uncategorized") continue;
      const category = categoryById.get(categoryId);
      if (category) category.channels.push(channel);
    }

    const uncategorizedChannels = [...channelById.values()].filter((ch) => !ch.parentId);

    if (format === "json") {
      const payload: Record<string, any> = {};
      const sortedCategories = toSortedByPosition([...categoryById.values()]);
      for (const category of sortedCategories) {
        payload[`Category: ${category.name} (${category.id})`] = toSortedByPosition(category.channels).map(
          (channel) => ({
            id: channel.id,
            name: channel.name,
            type: channel.typeLabel,
            threads: channel.threads.map((thread) => ({
              id: thread.id,
              name: thread.name,
              archived: thread.archived,
              locked: thread.locked,
            })),
          }),
        );
      }
      if (uncategorizedChannels.length) {
        payload["Category: Uncategorized"] = toSortedByPosition(uncategorizedChannels).map((channel) => ({
          id: channel.id,
          name: channel.name,
          type: channel.typeLabel,
          threads: channel.threads.map((thread) => ({
            id: thread.id,
            name: thread.name,
            archived: thread.archived,
            locked: thread.locked,
          })),
        }));
      }
      logger.info(JSON.stringify(payload, null, 2));
      return;
    }

    const lines: string[] = [];
    const sortedCategories = toSortedByPosition([...categoryById.values()]);
    for (const category of sortedCategories) {
      lines.push(`Category: ${category.name} (${category.id})`);
      const sortedChannels = toSortedByPosition(category.channels);
      if (!sortedChannels.length) {
        lines.push("  - (no channels)");
        continue;
      }
      for (const channel of sortedChannels) {
        lines.push(`  - Channel: ${channel.name} (${channel.typeLabel}, ${channel.id})`);
        for (const thread of channel.threads) {
          lines.push(`    - Thread: ${formatThreadLabel(thread)}`);
        }
      }
    }

    if (uncategorizedChannels.length) {
      lines.push(`Category: Uncategorized`);
      const sortedChannels = toSortedByPosition(uncategorizedChannels);
      for (const channel of sortedChannels) {
        lines.push(`  - Channel: ${channel.name} (${channel.typeLabel}, ${channel.id})`);
        for (const thread of channel.threads) {
          lines.push(`    - Thread: ${formatThreadLabel(thread)}`);
        }
      }
    }

    logger.info(lines.join("\n"));
  } finally {
    client.destroy();
  }
}

main().catch((err) => {
  logger.error("[channelHierarchy] Failed", err);
  process.exit(1);
});
