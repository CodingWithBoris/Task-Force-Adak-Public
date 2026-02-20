#!/usr/bin/env node
/**
 * @file src/scripts/dmByRole.ts
 * @description Provides the dm by role maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */

import { Client, GatewayIntentBits, Partials } from "discord.js";
import logger from "../utils/logger";
import IConfig from "../base/interfaces/IConfig";
import { loadConfig } from "../utils/configLoader";

const config: IConfig = loadConfig();

const ROLE_1 = "1439680258021265549";
const ROLE_2 = "1439680258021265550";

const MESSAGE_1 = "Please verify and apply within Task Force - Adak";
const MESSAGE_2 =
  "Hello, we have noticed you haven't applied within Task force - Adak please head over to the <#1440023896609783870>";

/**
 * @description Handles logic for maintenance script execution.
 * @returns Completes after applying side effects for this routine.
 */
async function main(): Promise<void> {
  const token = process.env.TOKEN || process.env.DISCORD_TOKEN || config.token;

  const guildId = process.env.GUILD_ID || config.guildId;

  if (!token) {
    throw new Error("Missing token. Set TOKEN/DISCORD_TOKEN or config.token.");
  }

  if (!guildId) {
    throw new Error("Missing guild ID. Set GUILD_ID or config.guildId.");
  }

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.DirectMessages,
    ],
    partials: [Partials.Channel],
  });

  client.once("ready", async () => {
    try {
      logger.info(`Logged in as ${client.user?.tag}`);

      const guild = await client.guilds.fetch(guildId);
      const members = await guild.members.fetch();

      let sent1 = 0;
      let sent2 = 0;

      for (const member of members.values()) {
        if (member.user.bot) continue;

        const roleIds = member.roles.cache
          .filter((role) => role.id !== guild.id) // remove @everyone
          .map((role) => role.id);

        // Only role 1
        if (roleIds.length === 1 && roleIds[0] === ROLE_1) {
          try {
            await member.send(MESSAGE_1);
            sent1++;
          } catch {
            logger.warn(`Could not DM ${member.user.tag}`);
          }
        }

        // Only role 2
        if (roleIds.length === 1 && roleIds[0] === ROLE_2) {
          try {
            await member.send(MESSAGE_2);
            sent2++;
          } catch {
            logger.warn(`Could not DM ${member.user.tag}`);
          }
        }
      }

      logger.info(`Role 1 messages sent: ${sent1}`);
      logger.info(`Role 2 messages sent: ${sent2}`);

      process.exit(0);
    } catch (err) {
      logger.error("[dmByRole] Failed", err);
      process.exit(1);
    }
  });

  await client.login(token);
}

main().catch((err) => {
  logger.error("[dmByRole] Startup failed", err);
  process.exit(1);
});
