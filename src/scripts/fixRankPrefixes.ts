/**
 * @file src/scripts/fixRankPrefixes.ts
 * @description Provides the fix rank prefixes maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import { Client, GatewayIntentBits, GuildMember } from "discord.js";
import IConfig from "../base/interfaces/IConfig";
import logger from "../utils/logger";
import { loadConfig } from "../utils/configLoader";

type ArgMap = Record<string, string | boolean | undefined>;

const DEFAULT_DELAY_MS = 200;
const PREFIX_REGEX = /^(?:\[[^\]]+\]\s*|[^|]+\s*\|\s*)/;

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
 * @description Handles postfix for maintenance script execution.
 * @param name - Input name required to run this routine.
 * @param postfixValues - Input postfix values required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function stripPostfix(name: string, postfixValues: string[]): string {
  for (const postfix of postfixValues) {
    const escaped = postfix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\s*\\|\\s*${escaped}\\s*$`);
    if (regex.test(name)) return name.replace(regex, "");
  }
  return name;
}

/**
 * @description Resolves highest rank for maintenance script execution.
 * @param member - Input member required to resolve runtime values.
 * @param cfg - Input cfg required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolveHighestRank(member: GuildMember, cfg: IConfig): string | null {
  const rankOrder = cfg.rankOrder ?? cfg.RankOrder ?? [];
  const rankRoles = cfg.rankRoles ?? cfg.RankSystem ?? {};

  for (const rank of rankOrder) {
    const roleId = String(rankRoles[rank] ?? "").trim();
    if (roleId && member.roles.cache.has(roleId)) {
      return rank;
    }
  }

  for (const [rank, roleIdRaw] of Object.entries(rankRoles)) {
    const roleId = String(roleIdRaw ?? "").trim();
    if (roleId && member.roles.cache.has(roleId)) {
      return rank;
    }
  }

  return null;
}

/**
 * @description Resolves faction postfix for maintenance script execution.
 * @param member - Input member required to resolve runtime values.
 * @param cfg - Input cfg required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolveFactionPostfix(member: GuildMember, cfg: IConfig): string | null {
  const postfixes = cfg.alliedFactionPostfixes ?? {};
  for (const [roleIdRaw, postfixRaw] of Object.entries(postfixes)) {
    const roleId = String(roleIdRaw ?? "").trim();
    const postfix = String(postfixRaw ?? "").trim();
    if (!roleId || !postfix) continue;
    if (member.roles.cache.has(roleId)) {
      return postfix;
    }
  }
  return null;
}

/**
 * @description Builds desired nickname for maintenance script execution.
 * @param member - Input member required to build the required output.
 * @param cfg - Input cfg required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildDesiredNickname(member: GuildMember, cfg: IConfig): string | null {
  const highestRank = resolveHighestRank(member, cfg);
  if (!highestRank) return null;

  const currentName = member.nickname ?? member.user.username;
  const postfixValues = Object.values(cfg.alliedFactionPostfixes ?? {}).map((value) =>
    String(value ?? "").trim()
  );
  const base = stripPostfix(currentName.replace(PREFIX_REGEX, "") || "", postfixValues).trim();
  const safeBase = base || member.user.username;

  const factionPostfix = resolveFactionPostfix(member, cfg);
  const postfix = factionPostfix ? ` | ${factionPostfix}` : "";
  return `${highestRank} | ${safeBase}${postfix}`;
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

  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  });

  await client.login(token);
  const guild = await client.guilds.fetch(guildId);
  await guild.members.fetch();

  let updated = 0;
  let skipped = 0;
  let noRank = 0;
  let unmanageable = 0;
  let errors = 0;

  for (const member of guild.members.cache.values()) {
    if (member.user.bot) continue;

    const desired = buildDesiredNickname(member, config);
    if (!desired) {
      noRank++;
      continue;
    }

    const current = member.nickname ?? member.user.username;
    if (current === desired) {
      skipped++;
      continue;
    }

    if (dryRun) {
      logger.info(`[dry-run] ${member.user.tag}: "${current}" -> "${desired}"`);
      updated++;
    } else if (!member.manageable) {
      logger.warn(`[fixRankPrefixes] Cannot rename ${member.user.tag}; member not manageable`);
      unmanageable++;
    } else {
      try {
        await member.setNickname(desired, "Restore rank prefix");
        updated++;
      } catch (err) {
        errors++;
        logger.error(`[fixRankPrefixes] Failed to rename ${member.user.tag}`, err);
      }
    }

    if (delayMs > 0) {
      await sleep(delayMs);
    }
  }

  logger.info(
    `[fixRankPrefixes] Done. Updated=${updated}, skipped=${skipped}, noRank=${noRank}, unmanageable=${unmanageable}, errors=${errors}`
  );

  client.destroy();
}

main().catch((err) => {
  logger.error("[fixRankPrefixes] Failed", err);
  process.exit(1);
});
