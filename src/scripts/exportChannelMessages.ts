/**
 * @file src/scripts/exportChannelMessages.ts
 * @description Provides the export channel messages maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import { Client, GatewayIntentBits, Message } from "discord.js";
import fs from "fs";
import path from "path";
import IConfig from "../base/interfaces/IConfig";
import logger from "../utils/logger";
import { loadConfig } from "../utils/configLoader";

const CHANNEL_ID = "1439680260940496925";
const OUTPUT_FILENAME = "output.txt";

const config: IConfig = loadConfig();

/**
 * @description Formats message for maintenance script execution.
 * @param message - Input message required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatMessage(message: Message): string {
  const timestamp = new Date(message.createdTimestamp).toISOString();
  const author = `${message.author.tag} (${message.author.id})`;
  const header = `[${timestamp}] ${author} | ${message.id}`;
  const content = message.content?.trim() || "[no content]";
  const lines = [header, content];

  if (message.attachments.size) {
    const urls = message.attachments.map((att) => att.url).join(" ");
    lines.push(`Attachments: ${urls}`);
  }

  if (message.embeds.length) {
    const summaries = message.embeds.map((embed) => {
      const parts = [embed.title, embed.description, embed.url].filter(Boolean);
      return parts.join(" | ");
    });
    lines.push(`Embeds: ${summaries.join(" || ")}`);
  }

  lines.push(`Jump: ${message.url}`);
  return lines.join("\n");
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
      const output = messages.map(formatMessage).join("\n\n---\n\n");
      const outputPath = path.resolve(process.cwd(), OUTPUT_FILENAME);

      fs.writeFileSync(outputPath, output, { encoding: "utf8" });
      logger.info(
        `[exportChannelMessages] Wrote ${messages.length} messages to ${outputPath}`
      );
    } catch (err) {
      logger.error("[exportChannelMessages] Failed", err);
      process.exitCode = 1;
    } finally {
      client.destroy();
    }
  });

  await client.login(token);
}

main().catch((err) => {
  logger.error("[exportChannelMessages] Unhandled error", err);
  process.exit(1);
});
