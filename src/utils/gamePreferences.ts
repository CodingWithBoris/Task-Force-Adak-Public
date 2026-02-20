/**
 * @file src/utils/gamePreferences.ts
 * @description Provides reusable game preference utilities that centralize shared helper behavior used throughout TF-A game features.
 */
import UserGamePreferenceModel from "../base/schemas/UserGamePreference";
import logger from "./logger";

/**
 * @description Resolves colorblind mode for shared utility behavior.
 * @param discordId - Input discord id required to resolve runtime values.
 * @returns Resolves when the routine has finished.
 */
export async function isColorBlindModeEnabled(discordId: string): Promise<boolean> {
  if (!discordId) return false;

  try {
    const preference = await UserGamePreferenceModel.findOne({ discordId })
      .select({ colorBlindMode: 1 })
      .lean();
    return Boolean(preference?.colorBlindMode);
  } catch (err) {
    logger.warn(`[GamePreferences] Failed to resolve colorblind mode for ${discordId}`, err);
    return false;
  }
}

/**
 * @description Resolves whether any user has colorblind mode enabled for shared utility behavior.
 * @param discordIds - Input discord ids required to resolve runtime values.
 * @returns Resolves when the routine has finished.
 */
export async function isAnyColorBlindModeEnabled(discordIds: string[]): Promise<boolean> {
  const uniqueIds = [...new Set(discordIds.filter(Boolean))];
  if (!uniqueIds.length) return false;

  try {
    const preference = await UserGamePreferenceModel.findOne({
      discordId: { $in: uniqueIds },
      colorBlindMode: true,
    })
      .select({ _id: 1 })
      .lean();
    return Boolean(preference);
  } catch (err) {
    logger.warn("[GamePreferences] Failed to resolve colorblind mode for participant set", err);
    return false;
  }
}
