import mongoose from "mongoose";
import RosterEntryModel from "../base/schemas/RosterEntry";
import IConfig from "../base/interfaces/IConfig";
import logger from "../utils/logger";
import { DEFAULT_PLATOON_NAME } from "../utils/unitConfig";
import { loadConfig } from "../utils/configLoader";

const config: IConfig = loadConfig();

const platoonMap = config.platoons ?? {};
const useFirstPlatoon = process.argv.includes("--use-first");

function normalizeLabel(input?: string | null): string {
  return (input ?? "").trim().toLowerCase();
}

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

function choosePlatoon(company: string): string {
  const companyKey = resolveCompanyKey(company);
  if (!companyKey) return DEFAULT_PLATOON_NAME;
  const platoons = Object.keys(platoonMap[companyKey] ?? {});
  if (useFirstPlatoon && platoons.length > 0) {
    return platoons[0];
  }
  return DEFAULT_PLATOON_NAME;
}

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
