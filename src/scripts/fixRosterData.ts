/**
 * @file src/scripts/fixRosterData.ts
 * @description Provides the fix roster data maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import mongoose from "mongoose";
import RosterEntryModel from "../base/schemas/RosterEntry";
import IConfig from "../base/interfaces/IConfig";
import {
  canonicalizeRank,
  normalizePromotionDateMap,
  storageKeyForRank,
} from "../utils/ranks";
import logger from "../utils/logger";
import { DEFAULT_PLATOON_NAME } from "../utils/unitConfig";
import { loadConfig } from "../utils/configLoader";

const config: IConfig = loadConfig();

/**
 * @description Handles equal for maintenance script execution.
 * @param a - Input a required to run this routine.
 * @param b - Input b required to run this routine.
 * @returns True when the check passes; otherwise false.
 */
function mapsEqual(a: Map<string, Date>, b: Map<string, Date>): boolean {
  if (a.size !== b.size) return false;
  for (const [k, v] of a.entries()) {
    const other = b.get(k);
    if (!other) return false;
    if (v.getTime() !== other.getTime()) return false;
  }
  return true;
}

/**
 * @description Executes the main routine for maintenance script execution.
 * @returns Resolves when the routine has finished.
 */
async function run() {
  await mongoose.connect(config.mongoURI);
  logger.info("[fixRosterData] Connected to Mongo.");

  const entries = await RosterEntryModel.find().exec();
  let renamed = 0;
  let companyFixed = 0;
  let promoDatesAdded = 0;
  let saved = 0;

  for (const entry of entries) {
    const originalRank = entry.rank;
    const canonicalRank = canonicalizeRank(originalRank);
    const promoKey = storageKeyForRank(canonicalRank) || canonicalRank;

    let changed = false;
    if (canonicalRank !== originalRank) {
      entry.rank = canonicalRank;
      renamed++;
      changed = true;
    }

    if (entry.company && entry.company.toLowerCase() === "reserves") {
      entry.company = "Spades";
      companyFixed++;
      changed = true;
    }

    if (!entry.platoon || !entry.platoon.trim()) {
      entry.platoon = DEFAULT_PLATOON_NAME;
      changed = true;
    }

    const beforeMap = normalizePromotionDateMap(entry.promotionDates as any);
    const normalized = new Map<string, Date>();
    for (const [k, v] of beforeMap.entries()) {
      const key = storageKeyForRank(k) || k;
      normalized.set(key, v);
    }

    if (!normalized.has(promoKey)) {
      const fallback = entry.updatedAt || entry.createdAt || new Date();
      normalized.set(promoKey, fallback);
      promoDatesAdded++;
    }

    if (!mapsEqual(beforeMap, normalized)) {
      entry.promotionDates = normalized as any;
      entry.markModified("promotionDates");
      changed = true;
    }

    if (changed) {
      await entry.save();
      saved++;
    }
  }

  logger.info(
    `[fixRosterData] Processed ${entries.length} entries. Renamed: ${renamed}, company->Spades: ${companyFixed}, promo dates added: ${promoDatesAdded}, saved: ${saved}`
  );

  await mongoose.disconnect();
}

run()
  .then(() => {
    logger.info("[fixRosterData] Done.");
    process.exit(0);
  })
  .catch((err) => {
    logger.error("[fixRosterData] Failed", err);
    process.exit(1);
  });
