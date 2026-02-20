/**
 * @file src/scripts/listChannelTimezones.ts
 * @description Provides the list channel timezones maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import { Client, GatewayIntentBits, Message, MessageFlagsBitField } from "discord.js";
import fs from "fs";
import path from "path";
import IConfig from "../base/interfaces/IConfig";
import logger from "../utils/logger";
import { loadConfig } from "../utils/configLoader";
import { normalizeTimezoneLabel } from "../utils/timezone";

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
const OUTPUT_FILENAME = getArgValue("--output") ?? "channel_timezones.json";
const RAW_OUTPUT_FILENAME = getArgValue("--raw-output") ?? "channel_timezones_raw.txt";
const LINE_OUTPUT_FILENAME = getArgValue("--line-output") ?? "channel_timezones_lines.txt";

type TimezoneRecord = {
  discordId?: string;
  discordTag?: string;
  timezoneLine: string;
  timezoneRaw: string;
  timezoneNormalized: string;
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
function extractFromMessage(message: Message): TimezoneRecord[] {
  const payload = message.toJSON() as { components?: unknown };
  const texts: string[] = [];

  if (typeof message.content === "string" && message.content.trim()) {
    texts.push(message.content);
  }

  if (message.embeds?.length) {
    for (const embed of message.embeds) {
      if (embed.title) texts.push(embed.title);
      if (embed.description) texts.push(embed.description);
      if (embed.author?.name) texts.push(embed.author.name);
      if (embed.footer?.text) texts.push(embed.footer.text);
      if (embed.fields?.length) {
        for (const field of embed.fields) {
          if (field.name) texts.push(field.name);
          if (field.value) texts.push(field.value);
        }
      }
    }
  }

  if (message.flags?.has(MessageFlagsBitField.Flags.IsComponentsV2)) {
    collectTextContent(payload.components ?? message.components, texts);
  }

  if (!texts.length) return [];

  const lines = texts
    .join("\n")
    .split(/\r?\n/)
    .map((line) => line.replace(/^-#\s*/, "").trim())
    .filter(Boolean);

  let discordId = "";
  let discordTag = "";
  const timezones: Array<{ raw: string; line: string }> = [];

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
    const tzMatch = line.match(/timezone\s*:\s*(.*)$/i);
    if (tzMatch) {
      const raw = tzMatch[1] ?? "";
      timezones.push({ raw, line });
      continue;
    }
  }

  if (!timezones.length) return [];

  return timezones.map(({ raw, line }) => ({
    discordId: discordId || undefined,
    discordTag: discordTag || undefined,
    timezoneLine: line,
    timezoneRaw: raw,
    timezoneNormalized: normalizeTimezoneLabel(raw),
    messageId: message.id,
    messageTimestamp: new Date(message.createdTimestamp).toISOString(),
  }));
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
 * @description Logs summary for maintenance script execution.
 * @param records - Input records required to record the operation.
 * @returns Completes after applying side effects for this routine.
 */
function logSummary(records: TimezoneRecord[]): void {
  const uniqueUsers = new Set(records.map((r) => r.discordId).filter(Boolean)).size;
  const counts = new Map<string, number>();

  for (const record of records) {
    const label = record.timezoneRaw || record.timezoneNormalized;
    if (!label) continue;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  const sorted = Array.from(counts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return a[0].localeCompare(b[0]);
  });

  logger.info(`[TimezoneList] Records: ${records.length}`);
  logger.info(`[TimezoneList] Unique users: ${uniqueUsers}`);

  if (!sorted.length) return;
  const top = sorted.slice(0, 15);
  logger.info(`[TimezoneList] Top timezones: ${top.map(([tz, count]) => `${tz} (${count})`).join(", ")}`);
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
      const records: TimezoneRecord[] = [];
      for (const message of messages) {
        records.push(...extractFromMessage(message));
      }

      const outputPath = path.resolve(process.cwd(), OUTPUT_FILENAME);
      fs.writeFileSync(outputPath, JSON.stringify(records, null, 2), { encoding: "utf8" });
      logger.info(`[TimezoneList] Wrote ${records.length} records to ${outputPath}`);
      const rawLines = records.map((record) => record.timezoneRaw);
      const rawOutputPath = path.resolve(process.cwd(), RAW_OUTPUT_FILENAME);
      fs.writeFileSync(rawOutputPath, rawLines.join("\n"), { encoding: "utf8" });
      logger.info(`[TimezoneList] Wrote ${rawLines.length} raw timezones to ${rawOutputPath}`);
      const lineOutputPath = path.resolve(process.cwd(), LINE_OUTPUT_FILENAME);
      const timezoneLines = records.map((record) => record.timezoneLine);
      fs.writeFileSync(lineOutputPath, timezoneLines.join("\n"), { encoding: "utf8" });
      logger.info(`[TimezoneList] Wrote ${timezoneLines.length} timezone lines to ${lineOutputPath}`);
      logSummary(records);
    } catch (err) {
      logger.error("[TimezoneList] Failed", err);
      process.exitCode = 1;
    } finally {
      client.destroy();
    }
  });

  await client.login(token);
}

main().catch((err) => {
  logger.error("[TimezoneList] Unhandled error", err);
  process.exit(1);
});
