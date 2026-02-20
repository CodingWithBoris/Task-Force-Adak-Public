/**
 * @file src/scripts/forceSecondPlatoon.ts
 * @description Provides the force second platoon maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import { Client, GatewayIntentBits, GuildMember } from "discord.js";
import mongoose from "mongoose";
import IConfig from "../base/interfaces/IConfig";
import RosterEntryModel from "../base/schemas/RosterEntry";
import logger from "../utils/logger";
import { getAllPlatoonRoleIds, resolvePlatoonInfo } from "../utils/unitConfig";
import { loadConfig } from "../utils/configLoader";

type ArgMap = Record<string, string | boolean | undefined>;

const TARGET_PLATOON_LABEL = "2nd Platoon";
const DEFAULT_DELAY_MS = 350;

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
  return (input ?? "").trim().toLowerCase();
}

/**
 * @description Builds company role map for maintenance script execution.
 * @param cfg - Input cfg required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildCompanyRoleMap(cfg: IConfig): Array<{ label: string; roleId: string }> {
  const entries = Object.entries(cfg.companies ?? cfg.Companies ?? {});
  return entries.map(([label, roleId]) => ({ label, roleId: String(roleId) }));
}

/**
 * @description Resolves company from roles for maintenance script execution.
 * @param member - Input member required to resolve runtime values.
 * @param companyRoles - Input company roles required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolveCompanyFromRoles(
  member: GuildMember,
  companyRoles: Array<{ label: string; roleId: string }>
): string | null {
  for (const info of companyRoles) {
    if (member.roles.cache.has(info.roleId)) {
      return info.label;
    }
  }
  return null;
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
  const delayMs =
    typeof args.delay === "string" ? Number(args.delay) : DEFAULT_DELAY_MS;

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

  await mongoose.connect(config.mongoURI);

  const rosterEntries = await RosterEntryModel.find({}, { discordId: 1, company: 1, platoon: 1 }).exec();
  const rosterCompanyById = new Map<string, string>();
  for (const entry of rosterEntries) {
    if (entry.discordId && entry.company) {
      rosterCompanyById.set(entry.discordId, entry.company);
    }
  }

  const companyRoles = buildCompanyRoleMap(config);
  const platoonRoleIds = new Set(getAllPlatoonRoleIds(config));

  let updated = 0;
  let skipped = 0;
  let missing = 0;
  let errors = 0;

  for (const member of guild.members.cache.values()) {
    const companyLabel =
      resolveCompanyFromRoles(member, companyRoles) ??
      rosterCompanyById.get(member.id) ??
      null;

    if (!companyLabel) {
      missing++;
      continue;
    }

    const platoonInfo = resolvePlatoonInfo(config, companyLabel, TARGET_PLATOON_LABEL);
    if (!platoonInfo) {
      missing++;
      continue;
    }

    const currentPlatoonRoles = member.roles.cache
      .filter((role) => platoonRoleIds.has(role.id))
      .map((role) => role.id);

    const alreadyAssigned =
      currentPlatoonRoles.length === 1 && currentPlatoonRoles[0] === platoonInfo.roleId;

    if (alreadyAssigned) {
      skipped++;
      continue;
    }

    if (dryRun) {
      logger.info(`[dry-run] ${member.user.tag} -> ${companyLabel} / ${platoonInfo.name}`);
      updated++;
      continue;
    }

    try {
      if (currentPlatoonRoles.length > 0) {
        await member.roles.remove(currentPlatoonRoles);
      }
      await member.roles.add(platoonInfo.roleId);

      const entry = await RosterEntryModel.findOne({ discordId: member.id }).exec();
      if (entry) {
        entry.platoon = platoonInfo.name;
        await entry.save();
      }

      updated++;
    } catch (err) {
      errors++;
      logger.error(`[forceSecondPlatoon] Failed for ${member.user.tag}`, err);
    }

    if (delayMs > 0) {
      await sleep(delayMs);
    }
  }

  logger.info(
    `[forceSecondPlatoon] Done. Updated=${updated}, skipped=${skipped}, missing=${missing}, errors=${errors}`
  );

  await mongoose.disconnect();
  client.destroy();
}

main().catch((err) => {
  logger.error("[forceSecondPlatoon] Failed", err);
  process.exit(1);
});
