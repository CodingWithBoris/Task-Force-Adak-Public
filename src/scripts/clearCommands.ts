/**
 * @file src/scripts/clearCommands.ts
 * @description Provides the clear commands maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import { REST, Routes } from "discord.js";
import logger from "../utils/logger";
import IConfig from "../base/interfaces/IConfig";
import { loadConfig } from "../utils/configLoader";

type ClearMode = "guild" | "global" | "all";

const config: IConfig = loadConfig();

/**
 * @description Parses mode for maintenance script execution.
 * @returns Returns the computed result for this routine.
 */
function parseMode(): ClearMode {
  const args = process.argv.slice(2);
  const hasGuild = args.includes("--guild");
  const hasGlobal = args.includes("--global");
  const hasAll = args.includes("--all");

  if (hasAll || (hasGuild && hasGlobal)) {
    return "all";
  }
  if (hasGlobal) {
    return "global";
  }
  if (hasGuild) {
    return "guild";
  }

  // Default to guild commands; safer during development.
  return "guild";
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
  const clientId =
    process.env.CLIENT_ID ||
    config.clientId;
  const guildId =
    process.env.GUILD_ID ||
    config.guildId;

  if (!token) {
    throw new Error("Missing token. Set TOKEN/DISCORD_TOKEN or config.token.");
  }
  if (!clientId) {
    throw new Error("Missing client ID. Set CLIENT_ID or config.clientId.");
  }

  const mode = parseMode();

  if ((mode === "guild" || mode === "all") && !guildId) {
    throw new Error("Missing guild ID. Set GUILD_ID or config.guildId.");
  }

  const rest = new REST({ version: "10" }).setToken(token);

  if (mode === "guild" || mode === "all") {
    await rest.put(
      Routes.applicationGuildCommands(clientId, guildId),
      { body: [] }
    );
    logger.info("Cleared GUILD commands.");
  }

  if (mode === "global" || mode === "all") {
    await rest.put(Routes.applicationCommands(clientId), { body: [] });
    logger.info("Cleared GLOBAL commands.");
  }
}

main().catch((err) => {
  logger.error("[clearCommands] Failed", err);
  process.exit(1);
});
