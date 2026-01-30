import mongoose from "mongoose";
import fetch from "node-fetch";
import RosterEntryModel from "../base/schemas/RosterEntry";
import IConfig from "../base/interfaces/IConfig";
import logger from "../utils/logger";
import { DEFAULT_PLATOON_NAME } from "../utils/unitConfig";
import { loadConfig } from "../utils/configLoader";

const config: IConfig = loadConfig();
const RANK_ORDER = config.rankOrder ?? config.RankOrder ?? [];
const ASCENDING_RANK_ORDER = [...RANK_ORDER].reverse();

async function fetchRobloxId(discordId: string): Promise<string | null> {
  if (!config.bloxlinkApiKey || !config.guildId) {
    return null;
  }
  const url = `https://api.blox.link/v4/public/guilds/${config.guildId}/discord-to-roblox/${discordId}`;
  try {
    const res = await fetch(url, {
      headers: {
        Authorization: config.bloxlinkApiKey,
      },
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      logger.warn(`[Backfill] Failed to fetch Roblox ID for ${discordId}: ${res.status}`);
      return null;
    }
    const data = (await res.json()) as { robloxID?: string | number };
    if (!data?.robloxID) return null;
    return String(data.robloxID);
  } catch (err) {
    logger.error(`[Backfill] Error fetching Roblox ID for ${discordId}:`, err);
    return null;
  }
}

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

    if (!entry.robloxId || entry.robloxId.length === 0) {
      const robloxId = await fetchRobloxId(entry.discordId);
      if (robloxId) {
        entry.robloxId = robloxId;
        changed = true;
      }
    }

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
