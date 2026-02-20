/**
 * @file src/utils/timezone.ts
 * @description Provides reusable timezone utilities that centralize shared helper behavior used throughout TF-A features.
 */
const TZ_ABBREVIATIONS: Record<string, number> = {
  UTC: 0,
  GMT: 0,
  WET: 0,
  WEST: 1 * 60,
  BST: 1 * 60,
  EST: -5 * 60,
  EDT: -4 * 60,
  CST: -6 * 60,
  CDT: -5 * 60,
  MST: -7 * 60,
  MDT: -6 * 60,
  PST: -8 * 60,
  PDT: -7 * 60,
  AKST: -9 * 60,
  AKDT: -8 * 60,
  HST: -10 * 60,
  CET: 1 * 60,
  CEST: 2 * 60,
  EET: 2 * 60,
  EEST: 3 * 60,
  MSK: 3 * 60,
  TRT: 3 * 60,
  FET: 3 * 60,
  GST: 4 * 60,
  AZT: 4 * 60,
  AZST: 5 * 60,
  AMT: 4 * 60,
  AMST: 5 * 60,
  PKT: 5 * 60,
  IST: 5 * 60 + 30,
  NPT: 5 * 60 + 45,
  WIB: 7 * 60,
  ICT: 7 * 60,
  WITA: 8 * 60,
  SGT: 8 * 60,
  HKT: 8 * 60,
  PHT: 8 * 60,
  MYT: 8 * 60,
  AWST: 8 * 60,
  WIT: 9 * 60,
  JST: 9 * 60,
  KST: 9 * 60,
  ACST: 9 * 60 + 30,
  ACDT: 10 * 60 + 30,
  AEST: 10 * 60,
  AEDT: 11 * 60,
  NZST: 12 * 60,
  NZDT: 13 * 60,
  CHAST: 12 * 60 + 45,
  CHADT: 13 * 60 + 45,
};

/**
 * @description Handles iana timezone label for shared utility behavior.
 * @param input - Input input required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeIanaTimezoneLabel(input: string): string | null {
  const candidate = input.trim().replace(/\s+/g, "_");
  if (!candidate || !candidate.includes("/")) return null;

  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: candidate }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}

/**
 * @description Handles iana timezone offset minutes for shared utility behavior.
 * @param timeZone - Input time zone required to run this routine.
 * @param at - Input at required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function getIanaTimezoneOffsetMinutes(timeZone: string, at = new Date()): number | null {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const parts = formatter.formatToParts(at);
    const getPart = (type: string): number =>
      Number(parts.find((part) => part.type === type)?.value ?? Number.NaN);

    const year = getPart("year");
    const month = getPart("month");
    const day = getPart("day");
    const hour = getPart("hour");
    const minute = getPart("minute");
    const second = getPart("second");

    if (
      [year, month, day, hour, minute, second].some(
        (value) => !Number.isFinite(value),
      )
    ) {
      return null;
    }

    const zonedAsUtc = Date.UTC(
      year,
      month - 1,
      day,
      hour,
      minute,
      second,
    );
    const utcNow = Date.UTC(
      at.getUTCFullYear(),
      at.getUTCMonth(),
      at.getUTCDate(),
      at.getUTCHours(),
      at.getUTCMinutes(),
      at.getUTCSeconds(),
    );

    return Math.round((zonedAsUtc - utcNow) / 60000);
  } catch {
    return null;
  }
}

/**
 * @description Handles timezone label for shared utility behavior.
 * @param input - Input input required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function normalizeTimezoneLabel(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";

  const iana = normalizeIanaTimezoneLabel(trimmed);
  if (iana) return iana;

  const cleaned = trimmed.toUpperCase().replace(/\s+/g, "");
  if (!cleaned) return "";

  const suffixMatch = cleaned.match(/^(UTC|GMT)(\d{1,2})([+-])$/);
  if (suffixMatch) {
    const hours = Number(suffixMatch[2]);
    if (!Number.isFinite(hours)) return cleaned;
    return `${suffixMatch[1]}${suffixMatch[3]}${hours}`;
  }

  const match = cleaned.match(/^(UTC|GMT)([+-])(\d{1,2})(?::?(\d{2}))?$/);
  if (!match) return cleaned;

  const hours = Number(match[3]);
  const minutes = match[4] ? Number(match[4]) : 0;
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return cleaned;
  const minuteLabel = minutes ? `:${minutes.toString().padStart(2, "0")}` : "";
  return `${match[1]}${match[2]}${hours}${minuteLabel}`;
}

/**
 * @description Parses timezone offset for shared utility behavior.
 * @param input - Input input required to parse incoming input.
 * @param at - Input at required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
export function parseTimezoneOffset(input: string, at = new Date()): number | null {
  const cleaned = normalizeTimezoneLabel(input);
  if (!cleaned) return null;
  if (cleaned === "Z") return 0;
  if (cleaned.includes("/")) {
    return getIanaTimezoneOffsetMinutes(cleaned, at);
  }

  const abbrev = TZ_ABBREVIATIONS[cleaned];
  if (abbrev !== undefined) return abbrev;

  const match = cleaned.match(/^(UTC|GMT)([+-])(\d{1,2})(?::?(\d{2}))?$/);
  if (!match) return null;

  const sign = match[2] === "-" ? -1 : 1;
  const hours = Number(match[3]);
  const minutes = match[4] ? Number(match[4]) : 0;
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (hours > 14 || minutes > 59) return null;

  return sign * (hours * 60 + minutes);
}
