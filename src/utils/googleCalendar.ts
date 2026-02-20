/**
 * @file src/utils/googleCalendar.ts
 * @description Provides reusable Google Calendar link utilities used by TF-A event posting flows.
 */
type GoogleCalendarLinkOptions = {
  title: string;
  startUnix: number;
  durationMinutes?: number;
  details?: string;
  location?: string;
};

/**
 * @description Handles bounded number for shared utility behavior.
 * @param value - Input value required to run this routine.
 * @param min - Input min required to run this routine.
 * @param max - Input max required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * @description Handles calendar date string for shared utility behavior.
 * @param unix - Input unix required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function toCalendarDate(unix: number): string {
  const date = new Date(unix * 1000);
  const pad = (value: number) => value.toString().padStart(2, "0");

  return [
    date.getUTCFullYear().toString(),
    pad(date.getUTCMonth() + 1),
    pad(date.getUTCDate()),
    "T",
    pad(date.getUTCHours()),
    pad(date.getUTCMinutes()),
    pad(date.getUTCSeconds()),
    "Z",
  ].join("");
}

/**
 * @description Builds google calendar template url for shared utility behavior.
 * @param options - Input options required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildGoogleCalendarTemplateUrl(options: GoogleCalendarLinkOptions): string {
  const durationMinutes = clamp(
    Math.floor(options.durationMinutes ?? 90),
    15,
    24 * 60,
  );
  const endUnix = options.startUnix + durationMinutes * 60;

  const params = new URLSearchParams();
  params.set("action", "TEMPLATE");
  params.set("text", options.title.trim().slice(0, 150) || "TF-A Event");
  params.set("dates", `${toCalendarDate(options.startUnix)}/${toCalendarDate(endUnix)}`);

  const details = options.details?.trim();
  if (details) {
    params.set("details", details.slice(0, 1800));
  }

  const location = options.location?.trim();
  if (location) {
    params.set("location", location.slice(0, 300));
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
