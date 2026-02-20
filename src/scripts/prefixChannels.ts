/**
 * @file src/scripts/prefixChannels.ts
 * @description Provides the prefix channels maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import {
  ChannelType,
  Client,
  GatewayIntentBits,
  NonThreadGuildBasedChannel,
} from "discord.js";
import IConfig from "../base/interfaces/IConfig";
import logger from "../utils/logger";
import { loadConfig } from "../utils/configLoader";

const DEFAULT_PREFIX = "〡";
const DELAY_MS = 350;

const TEXT_TYPES: ChannelType[] = [ChannelType.GuildText, ChannelType.GuildAnnouncement];
const FORUM_TYPES: ChannelType[] = [ChannelType.GuildForum];
const VOICE_TYPES: ChannelType[] = [ChannelType.GuildVoice, ChannelType.GuildStageVoice];

type ArgMap = Record<string, string | boolean | undefined>;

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
 * @description Checks whether target channel meets expected conditions for maintenance script execution.
 * @param channel - Input channel required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
function isTargetChannel(channel: NonThreadGuildBasedChannel): boolean {
  return (
    TEXT_TYPES.includes(channel.type) ||
    FORUM_TYPES.includes(channel.type) ||
    VOICE_TYPES.includes(channel.type)
  );
}

/**
 * @description Handles logic for maintenance script execution.
 * @param ms - Input ms required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
 * @description Handles logic for maintenance script execution.
 * @returns Completes after applying side effects for this routine.
 */
async function main(): Promise<void> {
  const args = parseArgs();
  const prefix = typeof args.prefix === "string" ? args.prefix : DEFAULT_PREFIX;
  const guildId = typeof args.guild === "string" ? args.guild : config.guildId;
  const token =
    typeof args.token === "string"
      ? args.token
      : process.env.DISCORD_TOKEN ?? config.token;
  const dryRun = Boolean(args["dry-run"] || args.dryRun);

  if (!token) {
    throw new Error("Missing bot token. Provide --token or set DISCORD_TOKEN.");
  }

  if (!guildId) {
    throw new Error("Missing guild id. Provide --guild or set guildId in data/config.json.");
  }

  if (!prefix) {
    throw new Error("Prefix cannot be empty.");
  }

  const client = new Client({ intents: [GatewayIntentBits.Guilds] });
  await client.login(token);
  await waitForReady(client);

  try {
    const guild = await client.guilds.fetch(guildId);
    const channels = await guild.channels.fetch();
    const targets: NonThreadGuildBasedChannel[] = [];
    for (const channel of channels.values()) {
      if (!channel) continue;
      if (!isTargetChannel(channel)) continue;
      targets.push(channel);
    }

    let renamed = 0;
    let skipped = 0;
    let tooLong = 0;
    let failed = 0;

    for (const channel of targets) {
      const currentName = channel.name;
      if (currentName.startsWith(prefix)) {
        skipped++;
        continue;
      }

      const nextName = `${prefix}${currentName}`;
      if (nextName.length > 100) {
        tooLong++;
        logger.warn(`[prefix] Skipping ${currentName} (${channel.id}): new name too long.`);
        continue;
      }

      if (dryRun) {
        logger.info(`[dry-run] ${currentName} -> ${nextName}`);
        renamed++;
        continue;
      }

      try {
        await channel.setName(nextName, `Add channel prefix "${prefix}"`);
        renamed++;
      } catch (err) {
        failed++;
        logger.error(`[prefix] Failed to rename ${currentName} (${channel.id})`, err);
      }

      if (DELAY_MS > 0) {
        await sleep(DELAY_MS);
      }
    }

    logger.info(
      `[prefix] Done. Renamed: ${renamed}, skipped: ${skipped}, too long: ${tooLong}, failed: ${failed}.`
    );
  } finally {
    client.destroy();
  }
}

main().catch((err) => {
  logger.error("[prefix] Failed", err);
  process.exit(1);
});
