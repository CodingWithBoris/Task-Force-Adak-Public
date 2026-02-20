/**
 * @file src/utils/warningUtils.ts
 * @description Provides reusable warning utils utilities that centralize shared helper behavior used throughout TF-A features.
 */
const ILLEGAL_FIELD_CHARS = /[.$]/g;

/**
 * @description Handles warning key for shared utility behavior.
 * @param reason - Input reason required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function normalizeWarningKey(reason: string): string {
  return reason.replace(ILLEGAL_FIELD_CHARS, "_");
}
