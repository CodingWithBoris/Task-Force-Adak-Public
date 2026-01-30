import RosterEntryModel from "../base/schemas/RosterEntry";
import logger from "./logger";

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
