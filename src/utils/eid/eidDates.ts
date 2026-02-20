/**
 * @file src/utils/eid/eidDates.ts
 * @description Provides reusable eid dates utilities that centralize shared helper behavior used throughout TF-A features.
 */
/**
 * @description Adds months for shared utility behavior.
 * @param date - Input date required to add new entries.
 * @param months - Input months required to add new entries.
 * @returns Returns the computed result for this routine.
 */
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

/**
 * @description Formats date for shared utility behavior.
 * @param date - Input date required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
export function formatDate(date: Date): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, "0");
  const d = `${date.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * @description Formats display date for shared utility behavior.
 * @param value - Input value required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
export function formatDisplayDate(value: string): string {
  const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${d}/${m}/${y}`;
  }
  const altMatch = value.match(/^(\d{2})[\/-](\d{2})[\/-](\d{4})$/);
  if (altMatch) {
    const [, d, m, y] = altMatch;
    return `${d}/${m}/${y}`;
  }
  return value;
}

/**
 * @description Handles iso date for shared utility behavior.
 * @param value - Input value required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function toIsoDate(value: string): string | null {
  const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return isValidDateParts(Number(y), Number(m), Number(d)) ? value : null;
  }
  const altMatch = value.match(/^(\d{2})[\/-](\d{2})[\/-](\d{4})$/);
  if (altMatch) {
    const [, d, m, y] = altMatch;
    const year = Number(y);
    const month = Number(m);
    const day = Number(d);
    if (!isValidDateParts(year, month, day)) return null;
    return `${y}-${m}-${d}`;
  }
  return null;
}

/**
 * @description Checks whether valid date parts meets expected conditions for shared utility behavior.
 * @param year - Input year required to evaluate the current condition.
 * @param month - Input month required to evaluate the current condition.
 * @param day - Input day required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
function isValidDateParts(year: number, month: number, day: number): boolean {
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}
