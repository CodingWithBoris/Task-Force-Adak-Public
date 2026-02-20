/**
 * @file src/scripts/syncDepartmentsFromRoles.ts
 * @description Provides the sync departments from roles maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import { Client, GatewayIntentBits, GuildMember } from "discord.js";
import mongoose from "mongoose";
import IConfig from "../base/interfaces/IConfig";
import DepartmentMemberModel from "../base/schemas/DepartmentMember";
import logger from "../utils/logger";
import { DepartmentRankKey } from "../utils/departmentConfig";
import { loadConfig } from "../utils/configLoader";

type ArgMap = Record<string, string | boolean | undefined>;

type RankRole = {
  rank: DepartmentRankKey;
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
function normalizeLabel(input?: string | null): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  return trimmed.toLowerCase().replace(/\s+/g, " ");
}

/**
 * @description Resolves key for maintenance script execution.
 * @param map - Input map required to resolve runtime values.
 * @param label - Input label required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolveKey<T>(map: Record<string, T>, label: string): string | null {
  const target = normalizeLabel(label);
  if (!target) return null;
  for (const key of Object.keys(map)) {
    if (normalizeLabel(key) === target) return key;
  }
  return null;
}

/**
 * @description Resolves rank for maintenance script execution.
 * @param member - Input member required to resolve runtime values.
 * @param roles - Input roles required to resolve runtime values.
 * @param contextLabel - Input context label required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolveRank(
  member: GuildMember,
  roles: RankRole[],
  contextLabel: string
): DepartmentRankKey | null {
  const matches = roles.filter((role) => member.roles.cache.has(role.roleId));
  if (!matches.length) return null;
  if (matches.length > 1) {
    const seen = matches.map((match) => match.rank).join(", ");
    logger.warn(`[syncDepartmentsFromRoles] ${member.user.tag} has multiple ranks for ${contextLabel}: ${seen}`);
  }
  return matches[0].rank;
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
 * @description Handles entry for maintenance script execution.
 * @param member - Input member required to run this routine.
 * @param department - Input department required to run this routine.
 * @param subDepartment - Input sub department required to run this routine.
 * @param rank - Input rank required to run this routine.
 * @param dryRun - Input dry run required to run this routine.
 * @returns Resolves when the routine has finished.
 */
async function upsertEntry(
  member: GuildMember,
  department: string,
  subDepartment: string,
  rank: DepartmentRankKey,
  dryRun: boolean
): Promise<"created" | "updated" | "skipped" | "error"> {
  const existing = await DepartmentMemberModel.findOne({
    discordId: member.id,
    department,
    subDepartment,
  }).exec();

  if (!existing) {
    if (dryRun) {
      logger.info(`[dry-run] create ${member.user.tag} ${department}/${subDepartment || "None"} rank=${rank}`);
      return "created";
    }
    try {
      await DepartmentMemberModel.create({
        discordId: member.id,
        discordTag: member.user.tag,
        displayName: member.displayName,
        department,
        subDepartment,
        rank,
      });
      return "created";
    } catch (err) {
      logger.error(`[syncDepartmentsFromRoles] Failed to create ${member.user.tag}`, err);
      return "error";
    }
  }

  let changed = false;
  if (existing.rank !== rank) {
    existing.rank = rank;
    changed = true;
  }
  if (existing.discordTag !== member.user.tag) {
    existing.discordTag = member.user.tag;
    changed = true;
  }
  if (existing.displayName !== member.displayName) {
    existing.displayName = member.displayName;
    changed = true;
  }

  if (!changed) {
    return "skipped";
  }

  if (dryRun) {
    logger.info(`[dry-run] update ${member.user.tag} ${department}/${subDepartment || "None"} rank=${rank}`);
    return "updated";
  }

  try {
    await existing.save();
    return "updated";
  } catch (err) {
    logger.error(`[syncDepartmentsFromRoles] Failed to update ${member.user.tag}`, err);
    return "error";
  }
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
  const includeBots = Boolean(args["include-bots"] || args.includeBots);
  const delayMs =
    typeof args.delay === "string" ? Number(args.delay) : DEFAULT_DELAY_MS;

  if (!token) {
    throw new Error("Missing bot token. Provide --token or set TOKEN/DISCORD_TOKEN.");
  }
  if (!guildId) {
    throw new Error("Missing guild id. Provide --guild or set guildId in data/config.json.");
  }

  const departments = (config.departments ?? (config as any).Departments ?? {}) as Record<string, string>;
  const subDepartments = (config.subDepartments ?? {}) as Record<string, Record<string, string>>;
  const departmentRanks = (config.departmentRanks ?? {}) as Record<
    string,
    {
      lead?: string;
      senior?: string;
      officers?: string;
      junior?: string;
      subDepartments?: Record<string, { senior?: string; officers?: string; junior?: string }>;
    }
  >;

  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  });

  await client.login(token);
  const guild = await client.guilds.fetch(guildId);
  await guild.members.fetch();

  await mongoose.connect(config.mongoURI);

  const memberList = includeBots
    ? guild.members.cache.values()
    : guild.members.cache.filter((m) => !m.user.bot).values();

  let created = 0;
  let updated = 0;
  let skipped = 0;
  let missingRank = 0;
  let errors = 0;

  for (const member of memberList) {
    for (const [departmentLabel, deptRoleIdRaw] of Object.entries(departments)) {
      const deptRoleId = String(deptRoleIdRaw ?? "").trim();
      const deptRankKey = resolveKey(departmentRanks, departmentLabel);
      const deptRankConfig = deptRankKey ? departmentRanks[deptRankKey] : undefined;
      const subKey = resolveKey(subDepartments, departmentLabel);
      const subMap = subKey ? subDepartments[subKey] : undefined;
      const hasSubDepartments = Boolean(subMap && Object.keys(subMap).length);

      if (hasSubDepartments) {
        const leadRoleId = deptRankConfig?.lead ? String(deptRankConfig.lead) : "";
        if (leadRoleId && member.roles.cache.has(leadRoleId)) {
          const result = await upsertEntry(member, departmentLabel, "", "lead", dryRun);
          if (result === "created") created++;
          else if (result === "updated") updated++;
          else if (result === "skipped") skipped++;
          else errors++;
        }

        for (const [subLabel, subRoleIdRaw] of Object.entries(subMap ?? {})) {
          const subRoleId = String(subRoleIdRaw ?? "").trim();
          const subRankConfigMap = deptRankConfig?.subDepartments ?? {};
          const subRankKey = resolveKey(subRankConfigMap, subLabel);
          const subRankConfig = subRankKey ? subRankConfigMap[subRankKey] : undefined;
          const rankRoles: RankRole[] = [
            subRankConfig?.senior ? { rank: "senior", roleId: String(subRankConfig.senior) } : null,
            subRankConfig?.officers ? { rank: "officers", roleId: String(subRankConfig.officers) } : null,
            subRankConfig?.junior ? { rank: "junior", roleId: String(subRankConfig.junior) } : null,
          ].filter(Boolean) as RankRole[];

          const hasSubRole = subRoleId ? member.roles.cache.has(subRoleId) : false;
          const rank = resolveRank(member, rankRoles, `${departmentLabel}/${subLabel}`);
          if (!hasSubRole && !rank) {
            continue;
          }
          if (!rank) {
            missingRank++;
            logger.warn(
              `[syncDepartmentsFromRoles] Missing rank for ${member.user.tag} in ${departmentLabel}/${subLabel}`
            );
            continue;
          }

          const result = await upsertEntry(member, departmentLabel, subLabel, rank, dryRun);
          if (result === "created") created++;
          else if (result === "updated") updated++;
          else if (result === "skipped") skipped++;
          else errors++;
        }

        continue;
      }

      const deptRankRoles: RankRole[] = [
        deptRankConfig?.lead ? { rank: "lead", roleId: String(deptRankConfig.lead) } : null,
        deptRankConfig?.senior ? { rank: "senior", roleId: String(deptRankConfig.senior) } : null,
        deptRankConfig?.officers ? { rank: "officers", roleId: String(deptRankConfig.officers) } : null,
        deptRankConfig?.junior ? { rank: "junior", roleId: String(deptRankConfig.junior) } : null,
      ].filter(Boolean) as RankRole[];

      const hasDeptRole = deptRoleId ? member.roles.cache.has(deptRoleId) : false;
      const rank = resolveRank(member, deptRankRoles, departmentLabel);
      if (!hasDeptRole && !rank) {
        continue;
      }
      if (!rank) {
        missingRank++;
        logger.warn(`[syncDepartmentsFromRoles] Missing rank for ${member.user.tag} in ${departmentLabel}`);
        continue;
      }

      const result = await upsertEntry(member, departmentLabel, "", rank, dryRun);
      if (result === "created") created++;
      else if (result === "updated") updated++;
      else if (result === "skipped") skipped++;
      else errors++;
    }

    if (delayMs > 0) {
      await sleep(delayMs);
    }
  }

  logger.info(
    `[syncDepartmentsFromRoles] Done. Created=${created}, Updated=${updated}, Skipped=${skipped}, MissingRank=${missingRank}, Errors=${errors}`
  );

  await mongoose.disconnect();
  client.destroy();
}

main().catch((err) => {
  logger.error("[syncDepartmentsFromRoles] Failed", err);
  process.exit(1);
});
