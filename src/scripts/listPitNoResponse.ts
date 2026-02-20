/**
 * @file src/scripts/listPitNoResponse.ts
 * @description Provides the list pit no response maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import fs from "fs";
import path from "path";
import { Client, GatewayIntentBits } from "discord.js";
import IConfig from "../base/interfaces/IConfig";
import logger from "../utils/logger";
import { loadConfig } from "../utils/configLoader";

const config: IConfig = loadConfig();

const ROLE_ID = "1439680258239496339";
const OUTPUT_FILENAME = "pit_no_response.txt";

/**
 * @description Retrieves token for maintenance script execution.
 * @param configData - Input config data required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getToken(configData: IConfig): string {
  return process.env.TOKEN || process.env.DISCORD_TOKEN || configData.token || "";
}

/**
 * @description Handles logic for maintenance script execution.
 * @returns Completes after applying side effects for this routine.
 */
async function main(): Promise<void> {
  const token = getToken(config);
  if (!token) {
    throw new Error("Missing bot token. Set TOKEN/DISCORD_TOKEN or config.token.");
  }
  if (!config.guildId) {
    throw new Error("Missing guildId in config.");
  }

  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  });

  client.once("ready", async () => {
    try {
      const guild = await client.guilds.fetch(config.guildId);

      const lines: string[] = [];
      let after: string | undefined;

      while (true) {
        const batch = await guild.members.list({ limit: 1000, after });
        if (!batch.size) break;

        for (const member of batch.values()) {
          if (member.roles.cache.has(ROLE_ID)) {
            lines.push(`<@${member.id}> No response`);
          }
        }

        after = batch.last()?.id;
        if (batch.size < 1000) break;
      }

      const outputPath = path.resolve(process.cwd(), OUTPUT_FILENAME);
      fs.writeFileSync(outputPath, lines.join("\n"), { encoding: "utf8" });
      logger.info(`[PITList] Wrote ${lines.length} lines to ${outputPath}`);
    } catch (err) {
      logger.error("[PITList] Failed", err);
      process.exitCode = 1;
    } finally {
      client.destroy();
    }
  });

  await client.login(token);
}

main().catch((err) => {
  logger.error("[PITList] Failed", err);
  process.exit(1);
});
