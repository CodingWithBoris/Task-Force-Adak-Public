/**
 * @file src/interactions/eventFormatWizard/messageSeparators.ts
 * @description Shared separator tokens and metadata for event announcement containers.
 */
export const EVENT_MESSAGE_SEPARATOR_TOKENS = {
  SMALL_VISIBLE: "[[SEP_SMALL_VISIBLE]]",
  BIG_VISIBLE: "[[SEP_BIG_VISIBLE]]",
  SMALL_INVISIBLE: "[[SEP_SMALL_INVISIBLE]]",
  BIG_INVISIBLE: "[[SEP_BIG_INVISIBLE]]",
} as const;

export type EventMessageSeparatorToken =
  (typeof EVENT_MESSAGE_SEPARATOR_TOKENS)[keyof typeof EVENT_MESSAGE_SEPARATOR_TOKENS];

export type EventMessageSeparatorSpec = {
  token: EventMessageSeparatorToken;
  divider: boolean;
  spacing: 1 | 2;
};

const EVENT_MESSAGE_SEPARATOR_SPEC_MAP: Record<
  EventMessageSeparatorToken,
  Omit<EventMessageSeparatorSpec, "token">
> = {
  [EVENT_MESSAGE_SEPARATOR_TOKENS.SMALL_VISIBLE]: { divider: true, spacing: 1 },
  [EVENT_MESSAGE_SEPARATOR_TOKENS.BIG_VISIBLE]: { divider: true, spacing: 2 },
  [EVENT_MESSAGE_SEPARATOR_TOKENS.SMALL_INVISIBLE]: { divider: false, spacing: 1 },
  [EVENT_MESSAGE_SEPARATOR_TOKENS.BIG_INVISIBLE]: { divider: false, spacing: 2 },
};

export const EVENT_MESSAGE_SECTION_DIVIDER = EVENT_MESSAGE_SEPARATOR_TOKENS.SMALL_VISIBLE;

export function getEventMessageSeparatorSpec(value: string): EventMessageSeparatorSpec | null {
  const token = value.trim() as EventMessageSeparatorToken;
  const spec = EVENT_MESSAGE_SEPARATOR_SPEC_MAP[token];
  if (!spec) return null;
  return {
    token,
    divider: spec.divider,
    spacing: spec.spacing,
  };
}
