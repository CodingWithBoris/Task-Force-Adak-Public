/**
 * @file src/utils/rosterUtils.ts
 * @description Provides reusable roster utils utilities that centralize shared helper behavior used throughout TF-A features.
 */
import RosterEntryModel from "../base/schemas/RosterEntry";
import logger from "./logger";

/**
 * @description Updates last seen for shared utility behavior.
 * @param discordId - Input discord id required to update existing data.
 * @returns Resolves when the routine has finished.
 */
export async function updateLastSeen(discordId?: string) {
  if (!discordId) return;
  try {
    const now = new Date();
    const entry = await RosterEntryModel.findOneAndUpdate(
      { discordId },
      { lastSeen: now },
      { new: true },
    );
    if (!entry) {
      logger.warn(`[Roster] No roster entry for ${discordId} while updating lastSeen.`);
    }
  } catch (err) {
    logger.error("[Roster] Failed to update lastSeen", err);
  }
}
