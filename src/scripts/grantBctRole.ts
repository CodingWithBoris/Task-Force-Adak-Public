/**
 * @file src/scripts/grantBctRole.ts
 * @description Provides the grant bct role maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import { Client, GatewayIntentBits, GuildMember } from "discord.js";
import IConfig from "../base/interfaces/IConfig";
import logger from "../utils/logger";
import { canonicalizeRank } from "../utils/ranks";
import { findBctRoleId } from "../utils/trainingRoles";
import { loadConfig } from "../utils/configLoader";

type ArgMap = Record<string, string | boolean | undefined>;

const DEFAULT_DELAY_MS = 200;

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
 * @description Handles label for maintenance script execution.
 * @param input - Input input required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeLabel(input?: string | null): string {
  return (input ?? "").trim();
}

/**
 * @description Retrieves above pvt role ids for maintenance script execution.
 * @param cfg - Input cfg required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getAbovePvtRoleIds(cfg: IConfig): Set<string> {
  const rankOrderRaw = cfg.rankOrder ?? cfg.RankOrder ?? [];
  const rankRoles = cfg.rankRoles ?? cfg.RankSystem ?? {};
  const rankOrder = rankOrderRaw.map((rank) => canonicalizeRank(rank));
  const pvtIndex = rankOrder.findIndex((rank) => rank === "PVT");

  if (pvtIndex === -1) {
    throw new Error("PVT not found in rankOrder. Update config.rankOrder.");
  }

  const aboveRanks = new Set(rankOrder.slice(pvtIndex + 1));
  const ids = new Set<string>();

  for (const [rank, roleIdRaw] of Object.entries(rankRoles)) {
    const canonical = canonicalizeRank(rank);
    if (!aboveRanks.has(canonical)) continue;
    const roleId = normalizeLabel(String(roleIdRaw ?? ""));
    if (roleId) ids.add(roleId);
  }

  return ids;
}

/**
 * @description Handles logic for maintenance script execution.
 * @param ms - Input ms required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
      : process.env.TOKEN ?? process.env.DISCORD_TOKEN ?? config.token;
  const dryRun = Boolean(args["dry-run"] || args.dryRun);
  const delayMs = typeof args.delay === "string" ? Number(args.delay) : DEFAULT_DELAY_MS;

  if (!token) {
    throw new Error("Missing bot token. Provide --token or set TOKEN/DISCORD_TOKEN.");
  }
  if (!guildId) {
    throw new Error("Missing guild id. Provide --guild or set guildId in data/config.json.");
  }

  const bctRoleId = findBctRoleId(config);
  if (!bctRoleId) {
    throw new Error("Could not find Basic Combat Training role in config.trainingRoles.");
  }

  const aboveRankRoleIds = getAbovePvtRoleIds(config);
  if (aboveRankRoleIds.size === 0) {
    throw new Error("No rank roles resolved above PVT.");
  }

  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  });

  await client.login(token);
  const guild = await client.guilds.fetch(guildId);
  await guild.members.fetch();

  let updated = 0;
  let skipped = 0;
  let errors = 0;

  for (const member of guild.members.cache.values()) {
    if (member.user.bot) continue;

    const hasAboveRank = member.roles.cache.some((role) => aboveRankRoleIds.has(role.id));
    if (!hasAboveRank) {
      skipped++;
      continue;
    }

    if (member.roles.cache.has(bctRoleId)) {
      skipped++;
      continue;
    }

    if (dryRun) {
      logger.info(`[dry-run] add BCT to ${member.user.tag}`);
      updated++;
    } else {
      try {
        await member.roles.add(bctRoleId, "Grant BCT to members above PVT");
        updated++;
      } catch (err) {
        errors++;
        logger.error(`[grantBctRole] Failed to add BCT to ${member.user.tag}`, err);
      }
    }

    if (delayMs > 0) {
      await sleep(delayMs);
    }
  }

  logger.info(`[grantBctRole] Done. Updated=${updated}, skipped=${skipped}, errors=${errors}`);
  client.destroy();
}

main().catch((err) => {
  logger.error("[grantBctRole] Failed", err);
  process.exit(1);
});
