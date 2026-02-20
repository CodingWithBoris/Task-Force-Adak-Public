/**
 * @file src/scripts/fillPromotionDates.ts
 * @description Provides the fill promotion dates maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
// scripts/fillPromotionDates.ts
import mongoose from "mongoose";
import RosterEntryModel from "../base/schemas/RosterEntry";
import IConfig from "../base/interfaces/IConfig";
import { storageKeyForRank } from "../utils/ranks";
import logger from "../utils/logger";
import { DEFAULT_PLATOON_NAME } from "../utils/unitConfig";
import { loadConfig } from "../utils/configLoader";

const DEFAULT_RANK_ORDER = [
  "G",
  "AFM",
  "Affialiated FL",
  "FR",
  "Allied FL",
  "T",
  "PVT",
  "PV2",
  "PFC",
  "SPC",
  "WO1",
  "CW2",
  "CW3",
  "CW4",
  "CW5",
  "O. Cdt.",
  "O_Cdt",
  "CPL",
  "SGT",
  "SSG",
  "SFC",
  "MSG",
  "1SG",
  "SGM",
  "2LT",
  "LT",
  "CPT",
  "MAJ",
  "LTC",
];

const config: IConfig = loadConfig();
const rankOrder = (config.rankOrder ?? config.RankOrder ?? DEFAULT_RANK_ORDER).filter(Boolean);
const rankKeys = (() => {
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const rank of rankOrder) {
    const key = storageKeyForRank(rank);
    if (key && !seen.has(key)) {
      seen.add(key);
      keys.push(key);
    }
  }
  const startKey = storageKeyForRank("PVT");
  const startIdx = keys.indexOf(startKey);
  return startIdx >= 0 ? keys.slice(startIdx) : keys;
})();

(async () => {
  if (!rankKeys.length) {
    logger.error("No rank keys available. Check config.rankOrder.");
    process.exit(1);
  }

  await mongoose.connect(config.mongoURI);
  logger.info("[fillPromotionDates] Connected to MongoDB.");

  // Today's date at script run
  const today = new Date();

  const entries = await RosterEntryModel.find().exec();

    for (const entry of entries) {
      if (!entry.platoon || !entry.platoon.trim()) {
        entry.platoon = DEFAULT_PLATOON_NAME;
      }
    const targetKey = storageKeyForRank(entry.rank);
    if (!targetKey) {
      logger.warn(`[fillPromotionDates] Skipping ${entry.discordTag} - unable to normalize rank '${entry.rank}'.`);
      continue;
    }

    const idx = rankKeys.indexOf(targetKey);
    if (idx === -1) {
      logger.warn(`[fillPromotionDates] Skipping ${entry.discordTag} - rank '${entry.rank}' not in rankOrder.`);
      continue;
    }

    const dateMap = new Map<string, Date>();
    for (let i = 0; i <= idx; i++) {
      dateMap.set(rankKeys[i], today);
    }

    entry.promotionDates = dateMap as any;
    entry.markModified("promotionDates");
    await entry.save();
    logger.info(`[fillPromotionDates] ${entry.discordTag} stamped: ${[...dateMap.keys()].join(", ")}`);
  }

  await mongoose.disconnect();
  logger.info("[fillPromotionDates] Done!");
  process.exit(0);
})();
