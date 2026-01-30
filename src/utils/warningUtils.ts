const ILLEGAL_FIELD_CHARS = /[.$]/g;

export function normalizeWarningKey(reason: string): string {
  return reason.replace(ILLEGAL_FIELD_CHARS, "_");
}
