/**
 * @file src/scripts/syncRosterFromRoles.ts
 * @description Provides the sync roster from roles maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import { Client, GatewayIntentBits, GuildMember } from "discord.js";
import mongoose from "mongoose";
import IConfig from "../base/interfaces/IConfig";
import RosterEntryModel from "../base/schemas/RosterEntry";
import logger from "../utils/logger";
import { stripPrefix } from "../interactions/modals/application/helpers";
import { canonicalizeRank } from "../utils/ranks";
import { DEFAULT_PLATOON_NAME, normalizeCompanyKey } from "../utils/unitConfig";
import { loadConfig } from "../utils/configLoader";

type ArgMap = Record<string, string | boolean | undefined>;

type CompanyRoleInfo = {
  label: string;
  roleId: string;
  key: string;
};

type PlatoonRoleInfo = {
  company: string;
  companyKey: string;
  name: string;
  roleId: string;
};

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
  return (input ?? "").trim().toLowerCase();
}

/**
 * @description Handles company for maintenance script execution.
 * @param input - Input input required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeCompany(input?: string | null): string | null {
  return normalizeCompanyKey(input) ?? (input ? normalizeLabel(input) : null);
}

/**
 * @description Handles display name for maintenance script execution.
 * @param input - Input input required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function cleanDisplayName(input: string): string {
  const cleaned = stripPrefix(input);
  return cleaned || input.trim();
}

/**
 * @description Builds company roles for maintenance script execution.
 * @param cfg - Input cfg required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildCompanyRoles(cfg: IConfig): CompanyRoleInfo[] {
  const entries = Object.entries(cfg.companies ?? cfg.Companies ?? {});
  return entries
    .map(([label, roleId]) => {
      const trimmed = String(roleId ?? "").trim();
      const key = normalizeCompany(label) ?? "";
      return { label, roleId: trimmed, key };
    })
    .filter((entry) => entry.roleId && entry.key);
}

/**
 * @description Builds platoon roles for maintenance script execution.
 * @param cfg - Input cfg required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildPlatoonRoles(cfg: IConfig): PlatoonRoleInfo[] {
  const platoons = cfg.platoons ?? {};
  const roles: PlatoonRoleInfo[] = [];
  for (const [company, platoonMap] of Object.entries(platoons)) {
    const companyKey = normalizeCompany(company) ?? "";
    if (!companyKey) continue;
    for (const [name, roleId] of Object.entries(platoonMap)) {
      const trimmed = String(roleId ?? "").trim();
      if (!trimmed) continue;
      roles.push({ company, companyKey, name, roleId: trimmed });
    }
  }
  return roles;
}

/**
 * @description Resolves company from roles for maintenance script execution.
 * @param member - Input member required to resolve runtime values.
 * @param companyRoles - Input company roles required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolveCompanyFromRoles(
  member: GuildMember,
  companyRoles: CompanyRoleInfo[]
): string | null {
  const matches = companyRoles.filter((info) => member.roles.cache.has(info.roleId));
  if (matches.length > 1) {
    const names = matches.map((match) => match.label).join(", ");
    logger.warn(`[syncRosterFromRoles] ${member.user.tag} has multiple company roles: ${names}`);
  }
  return matches[0]?.label ?? null;
}

/**
 * @description Resolves platoon from roles for maintenance script execution.
 * @param member - Input member required to resolve runtime values.
 * @param platoonRoles - Input platoon roles required to resolve runtime values.
 * @param companyLabel - Input company label required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolvePlatoonFromRoles(
  member: GuildMember,
  platoonRoles: PlatoonRoleInfo[],
  companyLabel?: string | null
): PlatoonRoleInfo | null {
  const matches = platoonRoles.filter((info) => member.roles.cache.has(info.roleId));
  if (matches.length === 0) return null;

  const companyKey = normalizeCompany(companyLabel ?? null);
  if (companyKey) {
    const inCompany = matches.filter((info) => info.companyKey === companyKey);
    if (inCompany.length > 0) {
      if (inCompany.length > 1) {
        const names = inCompany.map((match) => match.name).join(", ");
        logger.warn(`[syncRosterFromRoles] ${member.user.tag} has multiple platoon roles in ${companyLabel}: ${names}`);
      }
      return inCompany[0];
    }

    if (matches.length > 1) {
      const names = matches.map((match) => `${match.company}:${match.name}`).join(", ");
      logger.warn(
        `[syncRosterFromRoles] ${member.user.tag} has platoon roles that do not match ${companyLabel}: ${names}`
      );
      return null;
    }

    logger.warn(
      `[syncRosterFromRoles] ${member.user.tag} platoon role does not match company ${companyLabel}; using ${matches[0].company}`
    );
    return matches[0];
  }

  if (matches.length > 1) {
    const names = matches.map((match) => `${match.company}:${match.name}`).join(", ");
    logger.warn(`[syncRosterFromRoles] ${member.user.tag} has multiple platoon roles: ${names}`);
  }

  return matches[0];
}

/**
 * @description Handles primary role for maintenance script execution.
 * @param member - Input member required to run this routine.
 * @param cfg - Input cfg required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function determinePrimaryRole(member: GuildMember, cfg: IConfig): string {
  const roleOrder = cfg.roleOrder ?? [];
  const roleRoles = cfg.roleRoles ?? {};
  for (const roleName of roleOrder) {
    if (roleName === "Member") continue;
    const mapping = roleRoles[roleName];
    if (!mapping) continue;
    const ids = Array.isArray(mapping) ? mapping : [mapping];
    if (ids.some((id) => member.roles.cache.has(id))) {
      return roleName;
    }
  }
  return "Member";
}

/**
 * @description Handles class for maintenance script execution.
 * @param member - Input member required to run this routine.
 * @param cfg - Input cfg required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function determineClass(member: GuildMember, cfg: IConfig): string {
  const classRoles = cfg.classRoles ?? {};
  for (const [name, roleId] of Object.entries(classRoles)) {
    if (member.roles.cache.has(roleId)) {
      return name;
    }
  }
  return "Unassigned";
}

/**
 * @description Handles rank for maintenance script execution.
 * @param member - Input member required to run this routine.
 * @param cfg - Input cfg required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function determineRank(member: GuildMember, cfg: IConfig): string | null {
  const rankOrder = cfg.rankOrder ?? cfg.RankOrder ?? [];
  const rankRoles = cfg.rankRoles ?? cfg.RankSystem ?? {};

  for (const rank of rankOrder) {
    const roleId = rankRoles[rank];
    if (roleId && member.roles.cache.has(roleId)) {
      return canonicalizeRank(rank);
    }
  }

  for (const [rank, roleId] of Object.entries(rankRoles)) {
    if (member.roles.cache.has(roleId)) {
      return canonicalizeRank(rank);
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
  const createMissing = Boolean(args.create);
  const purgeLeft = Boolean(args["purge-left"] || args.purgeLeft || args["delete-left"] || args.deleteLeft);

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

  const companyRoles = buildCompanyRoles(config);
  const platoonRoles = buildPlatoonRoles(config);
  const memberIds = new Set(guild.members.cache.keys());

  let updated = 0;
  let created = 0;
  let skipped = 0;
  let missing = 0;
  let leftMarked = 0;
  let leftAlready = 0;
  let leftPurged = 0;
  let errors = 0;

  for (const member of guild.members.cache.values()) {
    const entry = await RosterEntryModel.findOne({ discordId: member.id });

    const cleanedDisplayName = cleanDisplayName(member.displayName);
    const normalizedDisplayName = cleanedDisplayName || member.displayName;

    let companyLabel = resolveCompanyFromRoles(member, companyRoles);
    const platoonInfo = resolvePlatoonFromRoles(member, platoonRoles, companyLabel);
    if (platoonInfo) {
      const companyKey = normalizeCompany(companyLabel ?? null);
      if (!companyKey || platoonInfo.companyKey !== companyKey) {
        companyLabel = platoonInfo.company;
      }
    }

    const derivedRole = determinePrimaryRole(member, config);
    const derivedClass = determineClass(member, config);
    const derivedRank = determineRank(member, config);

    if (!entry) {
      if (!createMissing || !companyLabel) {
        missing++;
        continue;
      }

      if (!derivedRank) {
        missing++;
        continue;
      }

      const platoonName = platoonInfo?.name ?? DEFAULT_PLATOON_NAME;
      if (dryRun) {
        logger.info(`[dry-run] create ${member.user.tag} company=${companyLabel} platoon=${platoonName}`);
        created++;
      } else {
        try {
          await RosterEntryModel.create({
            displayName: normalizedDisplayName,
            discordTag: member.user.tag,
            discordId: member.id,
            company: companyLabel,
            platoon: platoonName,
            rank: derivedRank,
            role: derivedRole,
            class: derivedClass,
            canBePromoted: true,
            promotionDates: new Map(),
            lastSeen: new Date(),
          });
          created++;
        } catch (err) {
          errors++;
          logger.error(`[syncRosterFromRoles] Failed to create entry for ${member.user.tag}`, err);
        }
      }

      if (delayMs > 0) {
        await sleep(delayMs);
      }
      continue;
    }

    const nextCompany = companyLabel ?? entry.company;
    const nextPlatoon =
      platoonInfo?.name ??
      (companyLabel ? DEFAULT_PLATOON_NAME : entry.platoon);
    const nextRank = derivedRank ?? entry.rank;

    let changed = false;
    if (entry.displayName !== normalizedDisplayName) {
      entry.displayName = normalizedDisplayName;
      changed = true;
    }
    if (entry.discordTag !== member.user.tag) {
      entry.discordTag = member.user.tag;
      changed = true;
    }
    if (entry.company !== nextCompany) {
      entry.company = nextCompany;
      changed = true;
    }
    if (entry.platoon !== nextPlatoon) {
      entry.platoon = nextPlatoon;
      changed = true;
    }
    if (entry.rank !== nextRank) {
      entry.rank = nextRank;
      changed = true;
    }
    if (entry.role !== derivedRole) {
      entry.role = derivedRole;
      changed = true;
    }
    if (entry.class !== derivedClass) {
      entry.class = derivedClass;
      changed = true;
    }

    if (!changed) {
      skipped++;
    } else if (dryRun) {
      logger.info(`[dry-run] update ${member.user.tag}`);
      updated++;
    } else {
      try {
        await entry.save();
        updated++;
      } catch (err) {
        errors++;
        logger.error(`[syncRosterFromRoles] Failed to update ${member.user.tag}`, err);
      }
    }

    if (delayMs > 0) {
      await sleep(delayMs);
    }
  }

  const rosterEntries = await RosterEntryModel.find({}, { discordId: 1, role: 1 }).exec();
  for (const entry of rosterEntries) {
    if (!entry.discordId || memberIds.has(entry.discordId)) {
      continue;
    }

    if (purgeLeft) {
      if (dryRun) {
        logger.info(`[dry-run] purge ${entry.discordId}`);
        leftPurged++;
        continue;
      }

      try {
        await entry.deleteOne();
        leftPurged++;
      } catch (err) {
        errors++;
        logger.error(`[syncRosterFromRoles] Failed to purge ${entry.discordId}`, err);
      }
      continue;
    }

    if (entry.role === "Left") {
      leftAlready++;
      continue;
    }

    if (dryRun) {
      logger.info(`[dry-run] mark left ${entry.discordId}`);
      leftMarked++;
      continue;
    }

    try {
      entry.role = "Left";
      await entry.save();
      leftMarked++;
    } catch (err) {
      errors++;
      logger.error(`[syncRosterFromRoles] Failed to mark ${entry.discordId} as Left`, err);
    }
  }

  logger.info(
    `[syncRosterFromRoles] Done. Updated=${updated}, Created=${created}, Skipped=${skipped}, Missing=${missing}, LeftMarked=${leftMarked}, LeftAlready=${leftAlready}, LeftPurged=${leftPurged}, Errors=${errors}`
  );

  await mongoose.disconnect();
  client.destroy();
}

main().catch((err) => {
  logger.error("[syncRosterFromRoles] Failed", err);
  process.exit(1);
});
