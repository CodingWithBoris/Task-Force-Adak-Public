/**
 * @file src/scripts/backfillApplicantTimezones.ts
 * @description Provides the backfill applicant timezones maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import { Client, GatewayIntentBits, Message, MessageFlagsBitField } from "discord.js";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import IConfig from "../base/interfaces/IConfig";
import RosterEntryModel from "../base/schemas/RosterEntry";
import logger from "../utils/logger";
import { loadConfig } from "../utils/configLoader";
import { normalizeTimezoneLabel, parseTimezoneOffset } from "../utils/timezone";

const config: IConfig = loadConfig();
const args = process.argv.slice(2);

/**
 * @description Retrieves arg value for maintenance script execution.
 * @param flag - Input flag required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getArgValue(flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1) return undefined;
  return args[idx + 1];
}

const CHANNEL_ID = getArgValue("--channel") ?? config.applicationReviewChannelId ?? "";
const OUTPUT_FILENAME = getArgValue("--output") ?? "applicant_timezones.json";
const SHOULD_APPLY = args.includes("--apply");

type TimezoneRecord = {
  discordId: string;
  discordTag?: string;
  timezoneRaw: string;
  timezone: string;
  offsetMinutes: number | null;
  messageId: string;
  messageTimestamp: string;
};

/**
 * @description Handles text content for maintenance script execution.
 * @param node - Input node required to run this routine.
 * @param out - Input out required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
function collectTextContent(node: unknown, out: string[]): void {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectTextContent(item, out);
    return;
  }
  if (typeof node !== "object") return;

  const record = node as Record<string, unknown>;
  if (typeof record.content === "string") {
    out.push(record.content);
  }

  for (const value of Object.values(record)) {
    if (value && typeof value === "object") {
      collectTextContent(value, out);
    }
  }
}

/**
 * @description Handles from message for maintenance script execution.
 * @param message - Input message required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function extractFromMessage(message: Message): TimezoneRecord | null {
  if (!message.flags?.has(MessageFlagsBitField.Flags.IsComponentsV2)) return null;

  const payload = message.toJSON() as { components?: unknown };
  const texts: string[] = [];
  collectTextContent(payload.components ?? message.components, texts);
  if (!texts.length) return null;

  const lines = texts
    .join("\n")
    .split(/\r?\n/)
    .map((line) => line.replace(/^-#\s*/, "").trim())
    .filter(Boolean);

  let discordId = "";
  let discordTag = "";
  let timezoneRaw = "";

  for (const line of lines) {
    const idMatch = line.match(/^Discord ID:\s*(\d{17,})/i);
    if (idMatch) {
      discordId = idMatch[1];
      continue;
    }
    const tagMatch = line.match(/^Discord Tag:\s*(.+)$/i);
    if (tagMatch) {
      discordTag = tagMatch[1].trim();
      continue;
    }
    const tzMatch = line.match(/^Timezone:\s*(.+)$/i);
    if (tzMatch) {
      timezoneRaw = tzMatch[1].trim();
      continue;
    }
  }

  if (!discordId || !timezoneRaw) return null;

  const timezone = normalizeTimezoneLabel(timezoneRaw);
  const offsetMinutes = parseTimezoneOffset(timezone);

  return {
    discordId,
    discordTag: discordTag || undefined,
    timezoneRaw,
    timezone,
    offsetMinutes,
    messageId: message.id,
    messageTimestamp: new Date(message.createdTimestamp).toISOString(),
  };
}

/**
 * @description Fetches all messages for maintenance script execution.
 * @param channel - Input channel required to fetch required data.
 * @returns Resolves when the routine has finished.
 */
async function fetchAllMessages(channel: any): Promise<Message[]> {
  const all: Message[] = [];
  let lastId: string | undefined;

  while (true) {
    const batch = await channel.messages.fetch({
      limit: 100,
      before: lastId,
    });
    if (!batch.size) break;
    all.push(...batch.values());
    lastId = batch.last()?.id;
    if (batch.size < 100) break;
  }

  return all.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
}

/**
 * @description Applies updates for maintenance script execution.
 * @param records - Input records required to apply the requested change.
 * @returns Completes after applying side effects for this routine.
 */
async function applyUpdates(records: TimezoneRecord[]): Promise<void> {
  await mongoose.connect(config.mongoURI);
  logger.info("[BackfillTimezones] Connected to MongoDB");

  let updated = 0;
  let missing = 0;

  for (const record of records) {
    if (!record.timezone) continue;
    const update: Record<string, unknown> = {
      timezone: record.timezone,
      timezoneUpdatedAt: new Date(record.messageTimestamp),
    };
    if (typeof record.offsetMinutes === "number") {
      update.timezoneOffsetMinutes = record.offsetMinutes;
    }

    const result = await RosterEntryModel.updateOne(
      { discordId: record.discordId },
      { $set: update },
    ).exec();

    if (result.matchedCount) {
      updated += 1;
    } else {
      missing += 1;
    }
  }

  logger.info(`[BackfillTimezones] Updated ${updated} roster entries (${missing} missing).`);
  await mongoose.disconnect();
  logger.info("[BackfillTimezones] Done.");
}

/**
 * @description Handles logic for maintenance script execution.
 * @returns Completes after applying side effects for this routine.
 */
async function main(): Promise<void> {
  const token =
    process.env.TOKEN ||
    process.env.DISCORD_TOKEN ||
    config.token;

  if (!token) {
    throw new Error("Missing token. Set TOKEN/DISCORD_TOKEN or config.token.");
  }
  if (!CHANNEL_ID) {
    throw new Error("Missing channel ID. Set --channel or config.applicationReviewChannelId.");
  }

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
  });

  client.once("ready", async () => {
    try {
      const channel = await client.channels.fetch(CHANNEL_ID);
      if (!channel || !channel.isTextBased() || channel.isDMBased()) {
        throw new Error("Channel is not a guild text channel.");
      }

      const messages = await fetchAllMessages(channel);
      const latestByUser = new Map<string, TimezoneRecord>();

      for (const message of messages) {
        const record = extractFromMessage(message);
        if (!record) continue;
        latestByUser.set(record.discordId, record);
      }

      const records = [...latestByUser.values()].sort((a, b) =>
        a.discordId.localeCompare(b.discordId),
      );
      const outputPath = path.resolve(process.cwd(), OUTPUT_FILENAME);
      fs.writeFileSync(outputPath, JSON.stringify(records, null, 2), { encoding: "utf8" });
      logger.info(`[BackfillTimezones] Wrote ${records.length} records to ${outputPath}`);

      if (SHOULD_APPLY) {
        await applyUpdates(records);
      }
    } catch (err) {
      logger.error("[BackfillTimezones] Failed", err);
      process.exitCode = 1;
    } finally {
      client.destroy();
    }
  });

  await client.login(token);
}

main().catch((err) => {
  logger.error("[BackfillTimezones] Unhandled error", err);
  process.exit(1);
});
