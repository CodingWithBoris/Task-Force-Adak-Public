/**
 * @file src/scripts/backfillRoster.ts
 * @description Provides the backfill roster maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import mongoose from "mongoose";
import RosterEntryModel from "../base/schemas/RosterEntry";
import IConfig from "../base/interfaces/IConfig";
import logger from "../utils/logger";
import { DEFAULT_PLATOON_NAME } from "../utils/unitConfig";
import { loadConfig } from "../utils/configLoader";

const config: IConfig = loadConfig();
const RANK_ORDER = config.rankOrder ?? config.RankOrder ?? [];
const ASCENDING_RANK_ORDER = [...RANK_ORDER].reverse();

/**
 * @description Handles logic for maintenance script execution.
 * @returns Resolves when the routine has finished.
 */
async function main() {
  await mongoose.connect(config.mongoURI);
  logger.info("[Backfill] Connected to MongoDB");

  const entries = await RosterEntryModel.find().exec();
  const now = new Date();
  let updated = 0;

  for (const entry of entries) {
    let changed = false;

    entry.lastSeen = now;
    changed = true;

    let promoMap: Map<string, Date>;
    if (entry.promotionDates instanceof Map) {
      promoMap = entry.promotionDates;
    } else if (entry.promotionDates && typeof entry.promotionDates === "object") {
      promoMap = new Map<string, Date>();
      for (const [key, value] of Object.entries(entry.promotionDates as Record<string, Date>)) {
        promoMap.set(key, new Date(value));
      }
    } else {
      promoMap = new Map<string, Date>();
    }

    const targetIndex = ASCENDING_RANK_ORDER.indexOf(entry.rank);
    const endIndex = targetIndex >= 0 ? targetIndex : ASCENDING_RANK_ORDER.length - 1;
    for (let i = 0; i <= endIndex; i++) {
      const rank = ASCENDING_RANK_ORDER[i];
      promoMap.set(rank, now);
    }
    entry.promotionDates = promoMap;
    changed = true;

    if (!entry.platoon || !entry.platoon.trim()) {
      entry.platoon = DEFAULT_PLATOON_NAME;
      changed = true;
    }

    if (changed) {
      await entry.save();
      updated++;
    }
  }

  logger.info(`[Backfill] Updated ${updated} roster entries.`);
  await mongoose.disconnect();
  logger.info("[Backfill] Done.");
}

main().catch((err) => {
  logger.error("[Backfill] Fatal error:", err);
  process.exit(1);
});
