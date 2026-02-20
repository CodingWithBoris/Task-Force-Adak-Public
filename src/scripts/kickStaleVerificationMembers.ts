/**
 * @file src/scripts/kickStaleVerificationMembers.ts
 * @description Provides the kick stale verification members maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import { Client, GatewayIntentBits, GuildMember } from "discord.js";
import IConfig from "../base/interfaces/IConfig";
import logger from "../utils/logger";
import { loadConfig } from "../utils/configLoader";

type ArgMap = Record<string, string | boolean | undefined>;
type CandidateKind = "verifiedOnly" | "unverifiedOnly";

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_VERIFIED_DAYS = 14;
const DEFAULT_UNVERIFIED_DAYS = 7;
const DEFAULT_DELAY_MS = 250;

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
 * @description Resolves numeric arg for maintenance script execution.
 * @param value - Input value required to resolve runtime values.
 * @param fallback - Input fallback required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function readNumberArg(value: string | boolean | undefined, fallback: number): number {
  if (typeof value !== "string") return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return parsed;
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
 * @description Resolves candidate kind for maintenance script execution.
 * @param member - Input member required to resolve runtime values.
 * @param verifiedRoleId - Input verified role id required to resolve runtime values.
 * @param unverifiedRoleId - Input unverified role id required to resolve runtime values.
 * @param nowMs - Input now ms required to resolve runtime values.
 * @param verifiedCutoffMs - Input verified cutoff ms required to resolve runtime values.
 * @param unverifiedCutoffMs - Input unverified cutoff ms required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function getCandidateKind(
  member: GuildMember,
  verifiedRoleId: string,
  unverifiedRoleId: string,
  nowMs: number,
  verifiedCutoffMs: number,
  unverifiedCutoffMs: number,
): CandidateKind | null {
  if (member.user.bot) return null;

  const joinedAtMs = member.joinedTimestamp ?? member.joinedAt?.getTime() ?? null;
  if (!joinedAtMs || joinedAtMs > nowMs) return null;

  const nonEveryoneRoleIds = member.roles.cache
    .filter((role) => role.id !== member.guild.id)
    .map((role) => role.id);

  if (nonEveryoneRoleIds.length !== 1) return null;
  const onlyRoleId = nonEveryoneRoleIds[0];
  const ageMs = nowMs - joinedAtMs;

  if (onlyRoleId === verifiedRoleId && ageMs > verifiedCutoffMs) {
    return "verifiedOnly";
  }
  if (onlyRoleId === unverifiedRoleId && ageMs > unverifiedCutoffMs) {
    return "unverifiedOnly";
  }

  return null;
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
  const verifiedDays = readNumberArg(args["verified-days"], DEFAULT_VERIFIED_DAYS);
  const unverifiedDays = readNumberArg(args["unverified-days"], DEFAULT_UNVERIFIED_DAYS);
  const delayMs = readNumberArg(args.delay, DEFAULT_DELAY_MS);

  if (!token) {
    throw new Error("Missing bot token. Provide --token or set TOKEN/DISCORD_TOKEN.");
  }
  if (!guildId) {
    throw new Error("Missing guild id. Provide --guild or set guildId in config.");
  }

  const verifiedRoleId = String(config.VerifiedRoleId ?? "").trim();
  const unverifiedRoleId = String(config.UnverifiedRoleId ?? "").trim();
  if (!verifiedRoleId || !unverifiedRoleId) {
    throw new Error("Missing VerifiedRoleId or UnverifiedRoleId in config.");
  }

  const verifiedCutoffMs = verifiedDays * DAY_MS;
  const unverifiedCutoffMs = unverifiedDays * DAY_MS;

  logger.info(
    `[kickStaleVerificationMembers] Start dryRun=${dryRun} verifiedDays>${verifiedDays} unverifiedDays>${unverifiedDays} delayMs=${delayMs}`,
  );

  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
  });

  await client.login(token);
  const guild = await client.guilds.fetch(guildId);

  let examined = 0;
  let matchedVerifiedOnly = 0;
  let matchedUnverifiedOnly = 0;
  let kicked = 0;
  let notKickable = 0;
  let failed = 0;

  let after: string | undefined;
  while (true) {
    const batch = await guild.members.list({ limit: 1000, after });
    if (!batch.size) break;

    const nowMs = Date.now();
    for (const member of batch.values()) {
      examined++;
      const candidateKind = getCandidateKind(
        member,
        verifiedRoleId,
        unverifiedRoleId,
        nowMs,
        verifiedCutoffMs,
        unverifiedCutoffMs,
      );
      if (!candidateKind) continue;

      if (candidateKind === "verifiedOnly") {
        matchedVerifiedOnly++;
      } else {
        matchedUnverifiedOnly++;
      }

      const reason =
        candidateKind === "verifiedOnly"
          ? `Verified-only member older than ${verifiedDays} days (automated cleanup)`
          : `Unverified-only member older than ${unverifiedDays} days (automated cleanup)`;

      if (dryRun) {
        logger.info(
          `[dry-run] kick ${member.user.tag} (${member.id}) type=${candidateKind} joined=${member.joinedAt?.toISOString() ?? "unknown"}`,
        );
      } else if (!member.kickable) {
        notKickable++;
        logger.warn(`[kickStaleVerificationMembers] Not kickable ${member.user.tag} (${member.id})`);
      } else {
        try {
          await member.kick(reason);
          kicked++;
          logger.info(`[kickStaleVerificationMembers] Kicked ${member.user.tag} (${member.id}) type=${candidateKind}`);
        } catch (err) {
          failed++;
          logger.error(
            `[kickStaleVerificationMembers] Failed to kick ${member.user.tag} (${member.id}) type=${candidateKind}`,
            err,
          );
        }
      }

      if (delayMs > 0) {
        await sleep(delayMs);
      }
    }

    after = batch.last()?.id;
    if (batch.size < 1000) break;
  }

  logger.info(
    `[kickStaleVerificationMembers] Done examined=${examined} matchedVerifiedOnly=${matchedVerifiedOnly} matchedUnverifiedOnly=${matchedUnverifiedOnly} kicked=${kicked} notKickable=${notKickable} failed=${failed} dryRun=${dryRun}`,
  );
  client.destroy();
}

main().catch((err) => {
  logger.error("[kickStaleVerificationMembers] Failed", err);
  process.exit(1);
});
