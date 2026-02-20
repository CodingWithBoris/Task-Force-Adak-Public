/**
 * @file src/scripts/backfillPlatoons.ts
 * @description Provides the backfill platoons maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import mongoose from "mongoose";
import RosterEntryModel from "../base/schemas/RosterEntry";
import IConfig from "../base/interfaces/IConfig";
import logger from "../utils/logger";
import { DEFAULT_PLATOON_NAME } from "../utils/unitConfig";
import { loadConfig } from "../utils/configLoader";

const config: IConfig = loadConfig();

const platoonMap = config.platoons ?? {};
const useFirstPlatoon = process.argv.includes("--use-first");

/**
 * @description Handles label for maintenance script execution.
 * @param input - Input input required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeLabel(input?: string | null): string {
  return (input ?? "").trim().toLowerCase();
}

/**
 * @description Resolves company key for maintenance script execution.
 * @param company - Input company required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolveCompanyKey(company: string): string | null {
  const target = normalizeLabel(company);
  if (!target) return null;
  for (const key of Object.keys(platoonMap)) {
    if (normalizeLabel(key) === target) {
      return key;
    }
  }
  return null;
}

/**
 * @description Handles platoon for maintenance script execution.
 * @param company - Input company required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function choosePlatoon(company: string): string {
  const companyKey = resolveCompanyKey(company);
  if (!companyKey) return DEFAULT_PLATOON_NAME;
  const platoons = Object.keys(platoonMap[companyKey] ?? {});
  if (useFirstPlatoon && platoons.length > 0) {
    return platoons[0];
  }
  return DEFAULT_PLATOON_NAME;
}

/**
 * @description Executes the main routine for maintenance script execution.
 * @returns Completes after applying side effects for this routine.
 */
async function run(): Promise<void> {
  await mongoose.connect(config.mongoURI);
  logger.info("[backfillPlatoons] Connected to MongoDB");

  const entries = await RosterEntryModel.find().exec();
  let updated = 0;
  let skipped = 0;

  for (const entry of entries) {
    const current = entry.platoon?.trim();
    if (current) {
      skipped++;
      continue;
    }
    entry.platoon = choosePlatoon(entry.company);
    await entry.save();
    updated++;
  }

  logger.info(`[backfillPlatoons] Updated ${updated} entries; skipped ${skipped}.`);
  await mongoose.disconnect();
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    logger.error("[backfillPlatoons] Failed", err);
    process.exit(1);
  });
