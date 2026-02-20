/**
 * @file src/interactions/eventFormatWizard/attendanceHelpers.ts
 * @description Extracted attendance helpers for Event Format Wizard to keep the main interaction file focused.
 */
import {
  APIMessageComponentEmoji,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ButtonInteraction,
  ChannelType,
  ContainerBuilder,
  Message,
  MessageFlagsBitField,
  ModalBuilder,
  ModalSubmitInteraction,
  SeparatorBuilder,
  SectionBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
} from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import EventAttendanceModel from "../../base/schemas/EventAttendance";
import logger from "../../utils/logger";
import {
  EVENT_MESSAGE_SECTION_DIVIDER,
  getEventMessageSeparatorSpec,
} from "./messageSeparators";

export const EVENT_ATTENDANCE_PREFIX = "event_attendance";
export const EVENT_ATTENDANCE_MODAL_PREFIX = "event_attendance_modal";
export const MAX_EXTRA_ATTENDANCE_BUTTONS = 10;
export type AttendanceChoice = "attend" | "maybe" | "unavailable";
export type AttendanceExtraButtonConfig = {
  id: string;
  label: string;
  emoji?: string;
  enabled: boolean;
  maxSelections?: number;
  requiredRoleIds?: string[];
};
export type AttendanceState = {
  attending: Set<string>;
  maybe: Set<string>;
  unavailable: Set<string>;
  extraSelections: Map<string, Set<string>>;
};
export type AttendanceKind = "event" | "training" | "operation" | "request" | "unknown";
export type AttendanceButtonConfig = {
  attendEnabled: boolean;
  attendLabel: string;
  attendEmoji?: string;
  maybeEnabled: boolean;
  maybeLabel: string;
  maybeEmoji?: string;
  unavailableEnabled: boolean;
  unavailableLabel: string;
  unavailableEmoji?: string;
  extraButtons: AttendanceExtraButtonConfig[];
};
type AttendancePersistMeta = {
  guildId?: string;
  channelId?: string;
  kind?: AttendanceKind;
  creatorUserId?: string;
  announcementContent?: string;
  setupThreadId?: string;
  eventTimeUnix?: number;
  reminder15SentAt?: Date | null;
  reminder15FallbackMessageIds?: string[] | null;
  buttonConfig?: AttendanceButtonConfig;
};
type AttendanceSetupInteraction = ButtonInteraction | ModalSubmitInteraction;
type AttendanceSetupButtonRecord = {
  id?: string;
  label?: string;
  emoji?: string;
  enabled?: boolean;
  maxSelections?: number;
  requiredRoleIds?: string[];
  userIds?: string[];
};
type AttendanceSetupRecord = {
  creatorUserId?: string;
  announcementContent?: string;
  guildId?: string;
  channelId?: string;
  kind?: AttendanceKind | string;
  setupThreadId?: string;
  attendEnabled?: boolean;
  attendLabel?: string;
  attendEmoji?: string;
  maybeEnabled?: boolean;
  maybeLabel?: string;
  maybeEmoji?: string;
  unavailableEnabled?: boolean;
  unavailableLabel?: string;
  unavailableEmoji?: string;
  eventTimeUnix?: number;
  reminder15SentAt?: Date | string | null;
  reminder15FallbackMessageIds?: string[];
  customButtons?: AttendanceSetupButtonRecord[];
};
type ParsedAnnouncementData = {
  content: string;
  calendarUrl?: string;
};

const attendanceState = new Map<string, AttendanceState>();
const DEFAULT_ATTEND_LABEL = "Attending";
const DEFAULT_MAYBE_LABEL = "Might Make It";
const DEFAULT_UNAVAILABLE_LABEL = "Unavailable";
const DEFAULT_EXTRA_BUTTON_LABEL = "Extra Option";
const MAX_EXTRA_BUTTON_SELECTIONS = 999;
const DEFAULT_ATTENDANCE_ANNOUNCEMENT = "# Event Announcement";
const ATTENDANCE_SETUP_SELECT = {
  creatorUserId: 1,
  announcementContent: 1,
  guildId: 1,
  channelId: 1,
  kind: 1,
  setupThreadId: 1,
  attendEnabled: 1,
  attendLabel: 1,
  attendEmoji: 1,
  maybeEnabled: 1,
  maybeLabel: 1,
  maybeEmoji: 1,
  unavailableEnabled: 1,
  unavailableLabel: 1,
  unavailableEmoji: 1,
  eventTimeUnix: 1,
  reminder15SentAt: 1,
  reminder15FallbackMessageIds: 1,
  customButtons: 1,
} as const;

/**
 * @description Builds a reusable container separator for interaction handling.
 * @param options - Input options required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildContainerSeparator(options?: { divider?: boolean; spacing?: 1 | 2 }): SeparatorBuilder {
  return new SeparatorBuilder()
    .setDivider(options?.divider ?? true)
    .setSpacing(options?.spacing ?? 1);
}

/**
 * @description Parses announcement content into content and separator segments for interaction handling.
 * @param announcementContent - Input announcement content required to split source data.
 * @returns Returns the computed result for this routine.
 */
type AnnouncementSegment =
  | { type: "content"; content: string }
  | { type: "separator"; divider: boolean; spacing: 1 | 2 };

/**
 * @description Removes a legacy top-level role mention line from announcement content.
 * @param announcementContent - Input announcement content required to sanitize incoming input.
 * @returns Returns the computed result for this routine.
 */
function stripTopRoleMentionLine(announcementContent: string): string {
  const lines = announcementContent.split(/\r?\n/);
  if (!lines.length) return announcementContent;
  if (!/^<@&\d{17,}>$/.test(lines[0].trim())) return announcementContent;

  const remaining = lines.slice(1);
  while (remaining.length > 0 && !remaining[0].trim()) {
    remaining.shift();
  }

  const sanitized = remaining.join("\n").trim();
  return sanitized || DEFAULT_ATTENDANCE_ANNOUNCEMENT;
}

function parseAnnouncementSegments(announcementContent: string): AnnouncementSegment[] {
  const raw = announcementContent.split(/\r?\n/);
  const segments: AnnouncementSegment[] = [];
  let current: string[] = [];

  const pushCurrent = () => {
    const block = current.join("\n").trim();
    if (block.length > 0) {
      segments.push({ type: "content", content: block });
    }
    current = [];
  };

  for (const line of raw) {
    const separatorSpec = getEventMessageSeparatorSpec(line.trim());
    if (separatorSpec) {
      pushCurrent();
      segments.push({
        type: "separator",
        divider: separatorSpec.divider,
        spacing: separatorSpec.spacing,
      });
      continue;
    }
    current.push(line);
  }

  pushCurrent();

  if (!segments.length) {
    return [{ type: "content", content: announcementContent }];
  }

  return segments;
}

/**
 * @description Extracts calendar accessory metadata from announcement content.
 * @param announcementContent - Input announcement content required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
function parseAnnouncementCalendarData(announcementContent: string): ParsedAnnouncementData {
  const normalizedContent = stripTopRoleMentionLine(announcementContent);
  const lines = normalizedContent.split(/\r?\n/);
  const markerPattern =
    /(?:\*\*`Calendar:`\*\*\s*)?\[Add to Google Calendar\]\((https?:\/\/[^\s)]+)\)/i;

  let calendarLineIndex = -1;
  let calendarUrl: string | undefined;

  for (let index = 0; index < lines.length; index += 1) {
    const match = lines[index].match(markerPattern);
    if (!match) continue;
    calendarLineIndex = index;
    calendarUrl = match[1];
    break;
  }

  if (calendarLineIndex < 0 || !calendarUrl) {
    return { content: normalizedContent };
  }

  const removed = new Set<number>([calendarLineIndex]);
  let cursor = calendarLineIndex - 1;

  while (cursor >= 0 && !lines[cursor].trim()) {
    removed.add(cursor);
    cursor -= 1;
  }

  if (cursor >= 0 && getEventMessageSeparatorSpec(lines[cursor].trim())) {
    removed.add(cursor);
  }

  const content = lines
    .filter((_, index) => !removed.has(index))
    .join("\n")
    .trim();

  return {
    content: content || DEFAULT_ATTENDANCE_ANNOUNCEMENT,
    calendarUrl,
  };
}

/**
 * @description Parses event unix time from announcement content.
 * @param announcementContent - Input announcement content required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
export function parseEventTimeUnixFromAnnouncementContent(
  announcementContent: string | undefined,
): number | undefined {
  if (!announcementContent) return undefined;

  const preferredMatch = announcementContent.match(/<t:(\d{9,11}):F>/i);
  const fallbackMatch = announcementContent.match(/<t:(\d{9,11}):[a-z]>/i);
  const rawUnix = preferredMatch?.[1] ?? fallbackMatch?.[1];
  if (!rawUnix) return undefined;

  const unix = Number(rawUnix);
  if (!Number.isFinite(unix) || unix <= 0) return undefined;
  return Math.floor(unix);
}

/**
 * @description Creates a fresh empty attendance state for interaction handling.
 * @returns Returns the computed result for this routine.
 */
export function createEmptyAttendanceState(): AttendanceState {
  return {
    attending: new Set<string>(),
    maybe: new Set<string>(),
    unavailable: new Set<string>(),
    extraSelections: new Map<string, Set<string>>(),
  };
}

/**
 * @description Caches attendance state for interaction handling.
 * @param messageId - Input message id required to cache runtime values.
 * @param state - Input state required to cache runtime values.
 * @returns Completes after applying side effects for this routine.
 */
export function cacheAttendanceState(messageId: string, state: AttendanceState): void {
  attendanceState.set(messageId, state);
}

/**
 * @description Retrieves attendance state for interaction handling.
 * @param messageId - Input message id required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export async function getAttendanceState(messageId: string): Promise<AttendanceState> {
  const cached = attendanceState.get(messageId);
  if (cached) return cached;

  try {
    const record = await EventAttendanceModel.findOne({ messageId })
      .select({ attendingUserIds: 1, maybeUserIds: 1, unavailableUserIds: 1, customButtons: 1 })
      .lean<{
        attendingUserIds?: string[];
        maybeUserIds?: string[];
        unavailableUserIds?: string[];
        customButtons?: AttendanceSetupButtonRecord[];
      }>();

    const attending = new Set<string>((record?.attendingUserIds ?? []).map(String));
    const maybe = new Set<string>();
    const unavailable = new Set<string>();
    const extraSelections = new Map<string, Set<string>>();

    for (const userId of record?.maybeUserIds ?? []) {
      const normalized = String(userId);
      if (!attending.has(normalized)) {
        maybe.add(normalized);
      }
    }

    for (const userId of record?.unavailableUserIds ?? []) {
      const normalized = String(userId);
      if (!attending.has(normalized) && !maybe.has(normalized)) {
        unavailable.add(normalized);
      }
    }

    for (const button of normalizeExtraButtons(record?.customButtons)) {
      const matchingRecord = (record?.customButtons ?? []).find(
        (entry) => sanitizeExtraButtonId(entry?.id) === button.id,
      );
      const userIds = Array.isArray(matchingRecord?.userIds)
        ? matchingRecord.userIds.map(String)
        : [];
      extraSelections.set(button.id, new Set<string>(userIds));
    }

    const state: AttendanceState = { attending, maybe, unavailable, extraSelections };
    attendanceState.set(messageId, state);
    return state;
  } catch (err) {
    logger.warn("[EventFormatWizard] Failed to load attendance state", err);
    const state: AttendanceState = {
      attending: new Set<string>(),
      maybe: new Set<string>(),
      unavailable: new Set<string>(),
      extraSelections: new Map<string, Set<string>>(),
    };
    attendanceState.set(messageId, state);
    return state;
  }
}

/**
 * @description Retrieves default attendance button config for interaction handling.
 * @returns Returns the computed result for this routine.
 */
export function getDefaultAttendanceButtonConfig(): AttendanceButtonConfig {
  return {
    attendEnabled: true,
    attendLabel: DEFAULT_ATTEND_LABEL,
    maybeEnabled: true,
    maybeLabel: DEFAULT_MAYBE_LABEL,
    unavailableEnabled: true,
    unavailableLabel: DEFAULT_UNAVAILABLE_LABEL,
    extraButtons: [],
  };
}

/**
 * @description Handles label for interaction handling.
 * @param raw - Input raw required to run this routine.
 * @param fallback - Input fallback required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function sanitizeButtonLabel(raw: string | undefined, fallback: string): string {
  const value = (raw ?? "").trim();
  if (!value) return fallback;
  return value.slice(0, 80);
}

/**
 * @description Handles emoji for interaction handling.
 * @param raw - Input raw required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function sanitizeButtonEmoji(raw: string | undefined): string | undefined {
  const value = (raw ?? "").trim();
  return value.length ? value : undefined;
}

/**
 * @description Normalizes button enabled for interaction handling.
 * @param value - Input value required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeButtonEnabled(value: boolean | undefined): boolean {
  return typeof value === "boolean" ? value : true;
}

/**
 * @description Normalizes max selections for extra attendance buttons.
 * @param value - Input value required to normalize runtime values.
 * @returns Returns the computed result for this routine.
 */
function normalizeMaxSelections(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const rounded = Math.floor(value);
  if (rounded < 1) return undefined;
  return Math.min(rounded, MAX_EXTRA_BUTTON_SELECTIONS);
}

/**
 * @description Normalizes required role ids for extra attendance buttons.
 * @param value - Input value required to normalize runtime values.
 * @returns Returns the computed result for this routine.
 */
function normalizeRequiredRoleIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const roleIds = value
    .map((entry) => String(entry ?? "").trim())
    .filter((entry) => /^\d{17,}$/.test(entry));
  return Array.from(new Set(roleIds));
}

/**
 * @description Parses required role ids from modal input text.
 * @param raw - Input raw required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
export function parseRequiredRoleIdsInput(raw: string | undefined): string[] {
  const value = (raw ?? "").trim();
  if (!value) return [];

  const mentions = Array.from(value.matchAll(/<@&(\d{17,})>/g)).map((match) => match[1]);
  const ids = Array.from(value.matchAll(/\b(\d{17,})\b/g)).map((match) => match[1]);
  return Array.from(new Set([...mentions, ...ids]));
}

/**
 * @description Sanitizes extra attendance button id for interaction handling.
 * @param raw - Input raw required to sanitize incoming input.
 * @returns Returns the computed result for this routine.
 */
function sanitizeExtraButtonId(raw: string | undefined): string {
  return (raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "")
    .slice(0, 30);
}

/**
 * @description Builds a unique extra attendance button id for interaction handling.
 * @param existingIds - Input existing ids required to avoid duplicate output.
 * @param seed - Input seed required to derive deterministic output.
 * @returns Returns the computed result for this routine.
 */
function buildUniqueExtraButtonId(existingIds: Set<string>, seed: string): string {
  const normalizedSeed = sanitizeExtraButtonId(seed) || "extra";
  const base = normalizedSeed.slice(0, 24) || "extra";
  let suffix = 1;
  let candidate = `${base}_${suffix}`;

  while (existingIds.has(candidate)) {
    suffix += 1;
    candidate = `${base}_${suffix}`;
  }

  return candidate;
}

/**
 * @description Normalizes extra attendance button list for interaction handling.
 * @param source - Input source required to normalize runtime values.
 * @returns Returns the computed result for this routine.
 */
function normalizeExtraButtons(
  source: AttendanceSetupButtonRecord[] | AttendanceExtraButtonConfig[] | undefined,
): AttendanceExtraButtonConfig[] {
  if (!Array.isArray(source)) return [];

  const result: AttendanceExtraButtonConfig[] = [];
  const usedIds = new Set<string>();

  for (const [index, entry] of source.entries()) {
    if (!entry || typeof entry !== "object") continue;

    const rawLabel = "label" in entry ? String(entry.label ?? "") : "";
    const label = sanitizeButtonLabel(rawLabel, `${DEFAULT_EXTRA_BUTTON_LABEL} ${index + 1}`);

    const rawId = "id" in entry ? String(entry.id ?? "") : "";
    const normalizedId = sanitizeExtraButtonId(rawId);
    const id = normalizedId && !usedIds.has(normalizedId)
      ? normalizedId
      : buildUniqueExtraButtonId(usedIds, `${label}_${index + 1}`);

    const emoji = "emoji" in entry ? sanitizeButtonEmoji(String(entry.emoji ?? "")) : undefined;
    const enabled = "enabled" in entry
      ? normalizeButtonEnabled(typeof entry.enabled === "boolean" ? entry.enabled : undefined)
      : true;
    const maxSelections = "maxSelections" in entry
      ? normalizeMaxSelections(entry.maxSelections)
      : undefined;
    const requiredRoleIds = "requiredRoleIds" in entry
      ? normalizeRequiredRoleIds(entry.requiredRoleIds)
      : [];

    usedIds.add(id);
    result.push({
      id,
      label,
      emoji,
      enabled,
      maxSelections,
      requiredRoleIds,
    });

    if (result.length >= MAX_EXTRA_ATTENDANCE_BUTTONS) {
      break;
    }
  }

  return result;
}

/**
 * @description Creates a new extra attendance button for interaction handling.
 * @param existingButtons - Input existing buttons required to avoid duplicate output.
 * @param labelInput - Input label input required to derive output.
 * @param emojiInput - Input emoji input required to derive output.
 * @returns Returns the computed result for this routine.
 */
export function createExtraAttendanceButton(
  existingButtons: AttendanceExtraButtonConfig[],
  labelInput: string,
  emojiInput?: string,
  options?: {
    maxSelections?: number;
    requiredRoleIds?: string[];
  },
): AttendanceExtraButtonConfig {
  const label = sanitizeButtonLabel(labelInput, DEFAULT_EXTRA_BUTTON_LABEL);
  const emoji = sanitizeButtonEmoji(emojiInput);
  const usedIds = new Set<string>(existingButtons.map((button) => button.id));
  const id = buildUniqueExtraButtonId(usedIds, label);
  const maxSelections = normalizeMaxSelections(options?.maxSelections);
  const requiredRoleIds = normalizeRequiredRoleIds(options?.requiredRoleIds ?? []);

  return {
    id,
    label,
    emoji,
    enabled: true,
    maxSelections,
    requiredRoleIds,
  };
}

/**
 * @description Retrieves attendance button config for interaction handling.
 * @param record - Input record required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getAttendanceButtonConfig(
  record?: Partial<{
    attendEnabled: boolean;
    attendLabel: string;
    attendEmoji?: string;
    maybeEnabled: boolean;
    maybeLabel: string;
    maybeEmoji?: string;
    unavailableEnabled: boolean;
    unavailableLabel: string;
    unavailableEmoji?: string;
    extraButtons?: AttendanceExtraButtonConfig[];
    customButtons?: AttendanceSetupButtonRecord[];
  }>,
): AttendanceButtonConfig {
  return {
    attendEnabled: normalizeButtonEnabled(record?.attendEnabled),
    attendLabel: sanitizeButtonLabel(record?.attendLabel, DEFAULT_ATTEND_LABEL),
    attendEmoji: sanitizeButtonEmoji(record?.attendEmoji),
    maybeEnabled: normalizeButtonEnabled(record?.maybeEnabled),
    maybeLabel: sanitizeButtonLabel(record?.maybeLabel, DEFAULT_MAYBE_LABEL),
    maybeEmoji: sanitizeButtonEmoji(record?.maybeEmoji),
    unavailableEnabled: normalizeButtonEnabled(record?.unavailableEnabled),
    unavailableLabel: sanitizeButtonLabel(record?.unavailableLabel, DEFAULT_UNAVAILABLE_LABEL),
    unavailableEmoji: sanitizeButtonEmoji(record?.unavailableEmoji),
    extraButtons: normalizeExtraButtons(record?.extraButtons ?? record?.customButtons),
  };
}

/**
 * @description Parses button emoji for interaction handling.
 * @param raw - Input raw required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
export function parseButtonEmoji(raw?: string): APIMessageComponentEmoji | undefined {
  const value = sanitizeButtonEmoji(raw);
  if (!value) return undefined;

  const customMatch = value.match(/^<(a?):([A-Za-z0-9_]{2,32}):(\d{17,})>$/);
  if (customMatch) {
    return {
      animated: customMatch[1] === "a",
      name: customMatch[2],
      id: customMatch[3],
    };
  }

  // Only allow real unicode emoji for non-custom input.
  // Reject raw IDs and free-form text so invalid values cannot break message sends.
  if (/^\d{17,}$/.test(value)) {
    return undefined;
  }

  const unicodeEmojiPattern = /^(?:\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?)*)$/u;
  const keycapEmojiPattern = /^(?:[#*0-9]\uFE0F?\u20E3)$/u;
  if (!unicodeEmojiPattern.test(value) && !keycapEmojiPattern.test(value)) {
    return undefined;
  }

  return { name: value };
}

/**
 * @description Extracts role mention ids from announcement content.
 * @param announcementContent - Input announcement content required to inspect source data.
 * @returns Returns the computed result for this routine.
 */
function extractMentionedRoleIds(announcementContent: string): string[] {
  const matches = Array.from(announcementContent.matchAll(/<@&(\d{17,})>/g));
  const roleIds = matches
    .map((match) => match[1])
    .filter((value) => value.length > 0);
  return Array.from(new Set(roleIds));
}

/**
 * @description Builds allowed mentions payload for announcement message edits.
 * @param announcementContent - Input announcement content required to build outgoing data.
 * @returns Returns the computed result for this routine.
 */
export function buildAnnouncementAllowedMentions(
  announcementContent: string,
): { parse: []; roles?: string[] } {
  const roleIds = extractMentionedRoleIds(announcementContent);
  if (!roleIds.length) {
    return { parse: [] };
  }

  return {
    parse: [],
    roles: roleIds,
  };
}

/**
 * @description Builds attendance summary for interaction handling.
 * @param state - Input state required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildAttendanceSummary(state: AttendanceState, config: AttendanceButtonConfig): string {
  const safeConfig = getAttendanceButtonConfig(config);
  const attending = Array.from(state.attending).sort();
  const maybe = Array.from(state.maybe).sort();
  const unavailable = Array.from(state.unavailable).sort();

  const attendingLine = attending.length
    ? attending.map((id) => `<@${id}>`).join(", ")
    : "None";
  const maybeLine = maybe.length
    ? maybe.map((id) => `<@${id}>`).join(", ")
    : "None";
  const unavailableLine = unavailable.length
    ? unavailable.map((id) => `<@${id}>`).join(", ")
    : "None";

  const lines = ["## Attendance"];
  if (safeConfig.attendEnabled || attending.length > 0) {
    lines.push(`**${safeConfig.attendLabel} (${attending.length}):** ${attendingLine}`);
  }
  if (safeConfig.maybeEnabled || maybe.length > 0) {
    lines.push(`**${safeConfig.maybeLabel} (${maybe.length}):** ${maybeLine}`);
  }
  if (safeConfig.unavailableEnabled || unavailable.length > 0) {
    lines.push(`**${safeConfig.unavailableLabel} (${unavailable.length}):** ${unavailableLine}`);
  }
  for (const extraButton of safeConfig.extraButtons) {
    const selected = Array.from(state.extraSelections.get(extraButton.id) ?? []).sort();
    if (!extraButton.enabled && selected.length === 0) {
      continue;
    }

    const selectedLine = selected.length
      ? selected.map((id) => `<@${id}>`).join(", ")
      : "None";
    const countLabel = extraButton.maxSelections
      ? `${selected.length}/${extraButton.maxSelections}`
      : `${selected.length}`;
    lines.push(`**${extraButton.label} (${countLabel}):** ${selectedLine}`);
  }
  if (lines.length === 1) {
    lines.push("Attendance is currently closed.");
  }
  return lines.join("\n");
}

/**
 * @description Persists attendance state for interaction handling.
 * @param messageId - Input message id required to persist required data.
 * @param state - Input state required to persist required data.
 * @param meta - Input meta required to persist required data.
 * @returns Completes after applying side effects for this routine.
 */
export async function persistAttendanceState(
  messageId: string,
  state: AttendanceState,
  meta?: AttendancePersistMeta,
): Promise<void> {
  const attendingUserIds = Array.from(state.attending).map(String);
  const maybeUserIds = Array.from(state.maybe)
    .map(String)
    .filter((userId) => !state.attending.has(userId));
  const unavailableUserIds = Array.from(state.unavailable)
    .map(String)
    .filter((userId) => !state.attending.has(userId) && !state.maybe.has(userId));

  const setPayload: Record<string, unknown> = {
    attendingUserIds,
    maybeUserIds,
    unavailableUserIds,
    lastInteractedAt: new Date(),
  };

  if (meta?.guildId !== undefined) setPayload.guildId = meta.guildId;
  if (meta?.channelId !== undefined) setPayload.channelId = meta.channelId;
  if (meta?.kind !== undefined) setPayload.kind = meta.kind;
  if (meta?.creatorUserId !== undefined) setPayload.creatorUserId = meta.creatorUserId;
  if (meta?.announcementContent !== undefined) setPayload.announcementContent = meta.announcementContent;
  if (meta?.setupThreadId !== undefined) setPayload.setupThreadId = meta.setupThreadId;
  if (meta?.eventTimeUnix !== undefined) setPayload.eventTimeUnix = meta.eventTimeUnix;
  if (meta?.reminder15SentAt !== undefined) setPayload.reminder15SentAt = meta.reminder15SentAt;
  if (meta?.reminder15FallbackMessageIds !== undefined) {
    setPayload.reminder15FallbackMessageIds = meta.reminder15FallbackMessageIds ?? [];
  }
  if (meta?.buttonConfig) {
    const buttonConfig = getAttendanceButtonConfig(meta.buttonConfig);
    setPayload.attendEnabled = buttonConfig.attendEnabled;
    setPayload.attendLabel = buttonConfig.attendLabel;
    setPayload.attendEmoji = buttonConfig.attendEmoji ?? "";
    setPayload.maybeEnabled = buttonConfig.maybeEnabled;
    setPayload.maybeLabel = buttonConfig.maybeLabel;
    setPayload.maybeEmoji = buttonConfig.maybeEmoji ?? "";
    setPayload.unavailableEnabled = buttonConfig.unavailableEnabled;
    setPayload.unavailableLabel = buttonConfig.unavailableLabel;
    setPayload.unavailableEmoji = buttonConfig.unavailableEmoji ?? "";
    setPayload.customButtons = buttonConfig.extraButtons.map((button) => ({
      id: button.id,
      label: button.label,
      emoji: button.emoji ?? "",
      enabled: button.enabled,
      maxSelections: button.maxSelections ?? null,
      requiredRoleIds: button.requiredRoleIds ?? [],
      userIds: Array.from(state.extraSelections.get(button.id) ?? []).map(String),
    }));
  }

  await EventAttendanceModel.updateOne(
    { messageId },
    { $set: setPayload },
    { upsert: true, setDefaultsOnInsert: true },
  ).exec();
}

/**
 * @description Builds attendance rows for interaction handling.
 * @param config - Input config required to build the required output.
 * @param state - Input state required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildAttendanceRows(
  config: AttendanceButtonConfig,
  state?: AttendanceState,
): ActionRowBuilder<ButtonBuilder>[] {
  const attending = state?.attending.size ?? 0;
  const maybe = state?.maybe.size ?? 0;
  const unavailable = state?.unavailable.size ?? 0;
  const safeConfig = getAttendanceButtonConfig(config);
  const buttons: ButtonBuilder[] = [];

  if (safeConfig.attendEnabled) {
    const attendButton = new ButtonBuilder()
      .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:attend`)
      .setLabel(`${safeConfig.attendLabel} (${attending})`)
      .setStyle(ButtonStyle.Success);
    const attendEmoji = parseButtonEmoji(safeConfig.attendEmoji);
    if (attendEmoji) {
      attendButton.setEmoji(attendEmoji);
    }
    buttons.push(attendButton);
  }

  if (safeConfig.maybeEnabled) {
    const maybeButton = new ButtonBuilder()
      .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:maybe`)
      .setLabel(`${safeConfig.maybeLabel} (${maybe})`)
      .setStyle(ButtonStyle.Primary);
    const maybeEmoji = parseButtonEmoji(safeConfig.maybeEmoji);
    if (maybeEmoji) {
      maybeButton.setEmoji(maybeEmoji);
    }
    buttons.push(maybeButton);
  }

  if (safeConfig.unavailableEnabled) {
    const unavailableButton = new ButtonBuilder()
      .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:unavailable`)
      .setLabel(`${safeConfig.unavailableLabel} (${unavailable})`)
      .setStyle(ButtonStyle.Secondary);
    const unavailableEmoji = parseButtonEmoji(safeConfig.unavailableEmoji);
    if (unavailableEmoji) {
      unavailableButton.setEmoji(unavailableEmoji);
    }
    buttons.push(unavailableButton);
  }

  for (const extraButton of safeConfig.extraButtons) {
    if (!extraButton.enabled) continue;

    const count = state?.extraSelections.get(extraButton.id)?.size ?? 0;
    const countLabel = extraButton.maxSelections
      ? `${count}/${extraButton.maxSelections}`
      : `${count}`;
    const customButton = new ButtonBuilder()
      .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:extra:${extraButton.id}`)
      .setLabel(`${extraButton.label} (${countLabel})`)
      .setStyle(ButtonStyle.Secondary);
    const extraEmoji = parseButtonEmoji(extraButton.emoji);
    if (extraEmoji) {
      customButton.setEmoji(extraEmoji);
    }
    buttons.push(customButton);
  }

  if (!buttons.length) {
    buttons.push(
      new ButtonBuilder()
        .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:disabled`)
        .setLabel("Attendance Closed")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(true),
    );
  }

  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  for (let index = 0; index < buttons.length; index += 5) {
    const chunk = buttons.slice(index, index + 5);
    rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(...chunk));
  }

  return rows;
}

/**
 * @description Prunes attendance state for disabled buttons for interaction handling.
 * @param state - Input state required to mutate runtime values.
 * @param config - Input config required to mutate runtime values.
 * @returns Completes after applying side effects for this routine.
 */
export function pruneAttendanceStateByConfig(state: AttendanceState, config: AttendanceButtonConfig): void {
  if (!config.attendEnabled) {
    state.attending.clear();
  }
  if (!config.maybeEnabled) {
    state.maybe.clear();
  }
  if (!config.unavailableEnabled) {
    state.unavailable.clear();
  }

  const enabledExtraIds = new Set(
    config.extraButtons.filter((button) => button.enabled).map((button) => button.id),
  );

  for (const button of config.extraButtons) {
    if (!button.enabled) continue;
    if (!state.extraSelections.has(button.id)) {
      state.extraSelections.set(button.id, new Set<string>());
    }
  }

  for (const buttonId of Array.from(state.extraSelections.keys())) {
    if (!enabledExtraIds.has(buttonId)) {
      state.extraSelections.delete(buttonId);
    }
  }
}

/**
 * @description Builds attendance message container for interaction handling.
 * @param announcementContent - Input announcement content required to build the required output.
 * @param state - Input state required to build the required output.
 * @param config - Input config required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildAttendanceMessageContainer(
  announcementContent: string,
  state: AttendanceState,
  config: AttendanceButtonConfig,
): ContainerBuilder {
  const container = new ContainerBuilder();
  const parsedAnnouncement = parseAnnouncementCalendarData(announcementContent);
  const segments = parseAnnouncementSegments(parsedAnnouncement.content);
  let hasContent = false;
  let calendarAccessoryAttached = false;

  for (const segment of segments) {
    if (segment.type === "separator") {
      if (!hasContent) continue;
      container.addSeparatorComponents(
        buildContainerSeparator({
          divider: segment.divider,
          spacing: segment.spacing,
        }),
      );
      continue;
    }

    if (parsedAnnouncement.calendarUrl && !calendarAccessoryAttached) {
      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(segment.content))
          .setButtonAccessory(
            new ButtonBuilder()
              .setStyle(ButtonStyle.Link)
              .setLabel("Add to Google Calendar")
              .setURL(parsedAnnouncement.calendarUrl),
          ),
      );
      calendarAccessoryAttached = true;
    } else {
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(segment.content));
    }

    hasContent = true;
  }

  const attendanceRows = buildAttendanceRows(config, state);

  container
    .addSeparatorComponents(buildContainerSeparator())
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(buildAttendanceSummary(state, config)))
    .addSeparatorComponents(buildContainerSeparator());

  for (const row of attendanceRows) {
    container.addActionRowComponents(row);
  }

  return container;
}

/**
 * @description Builds attendance labels modal for interaction handling.
 * @param messageId - Input message id required to build the required output.
 * @param config - Input config required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildAttendanceLabelsModal(
  messageId: string,
  config: AttendanceButtonConfig,
): ModalBuilder {
  const safeConfig = getAttendanceButtonConfig(config);
  const modal = new ModalBuilder()
    .setCustomId(`${EVENT_ATTENDANCE_MODAL_PREFIX}:labels:${messageId}`)
    .setTitle("Attendance Labels");

  const attendLabel = new TextInputBuilder()
    .setCustomId("attend_label")
    .setLabel("Attending Label")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder("Attending")
    .setValue(safeConfig.attendLabel);

  const maybeLabel = new TextInputBuilder()
    .setCustomId("maybe_label")
    .setLabel("Might Make It Label")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder("Might Make It")
    .setValue(safeConfig.maybeLabel);

  const unavailableLabel = new TextInputBuilder()
    .setCustomId("unavailable_label")
    .setLabel("Unavailable Label")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder("Unavailable")
    .setValue(safeConfig.unavailableLabel);

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(attendLabel),
    new ActionRowBuilder<TextInputBuilder>().addComponents(maybeLabel),
    new ActionRowBuilder<TextInputBuilder>().addComponents(unavailableLabel),
  );

  return modal;
}

/**
 * @description Builds attendance emojis modal for interaction handling.
 * @param messageId - Input message id required to build the required output.
 * @param config - Input config required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildAttendanceEmojisModal(
  messageId: string,
  config: AttendanceButtonConfig,
): ModalBuilder {
  const safeConfig = getAttendanceButtonConfig(config);
  const modal = new ModalBuilder()
    .setCustomId(`${EVENT_ATTENDANCE_MODAL_PREFIX}:emojis:${messageId}`)
    .setTitle("Attendance Emojis");

  const attendEmoji = new TextInputBuilder()
    .setCustomId("attend_emoji")
    .setLabel("Attending Emoji (optional)")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder("Unicode emoji or <:name:id>");
  if (safeConfig.attendEmoji) {
    attendEmoji.setValue(safeConfig.attendEmoji);
  }

  const maybeEmoji = new TextInputBuilder()
    .setCustomId("maybe_emoji")
    .setLabel("Might Make It Emoji (optional)")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder("Unicode emoji or <:name:id>");
  if (safeConfig.maybeEmoji) {
    maybeEmoji.setValue(safeConfig.maybeEmoji);
  }

  const unavailableEmoji = new TextInputBuilder()
    .setCustomId("unavailable_emoji")
    .setLabel("Unavailable Emoji (optional)")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder("Unicode emoji or <:name:id>");
  if (safeConfig.unavailableEmoji) {
    unavailableEmoji.setValue(safeConfig.unavailableEmoji);
  }

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(attendEmoji),
    new ActionRowBuilder<TextInputBuilder>().addComponents(maybeEmoji),
    new ActionRowBuilder<TextInputBuilder>().addComponents(unavailableEmoji),
  );

  return modal;
}

/**
 * @description Builds attendance announcement modal for interaction handling.
 * @param messageId - Input message id required to build the required output.
 * @param announcementContent - Input announcement content required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildAttendanceAnnouncementModal(
  messageId: string,
  announcementContent: string,
): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId(`${EVENT_ATTENDANCE_MODAL_PREFIX}:announcement:${messageId}`)
    .setTitle("Edit Event Message");

  const contentInput = new TextInputBuilder()
    .setCustomId("announcement_content")
    .setLabel("Event Message Content")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(4000)
    .setPlaceholder("Update the event message content.");

  const normalized = announcementContent.trim();
  if (normalized.length > 0) {
    contentInput.setValue(normalized.slice(0, 4000));
  }

  modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(contentInput));
  return modal;
}

/**
 * @description Builds extra attendance button modal for interaction handling.
 * @param messageId - Input message id required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildAttendanceAddButtonModal(messageId: string): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId(`${EVENT_ATTENDANCE_MODAL_PREFIX}:add_button:${messageId}`)
    .setTitle("Add Extra Button");

  const labelInput = new TextInputBuilder()
    .setCustomId("extra_button_label")
    .setLabel("Button Label")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(80)
    .setPlaceholder("Example: Late Arrival");

  const emojiInput = new TextInputBuilder()
    .setCustomId("extra_button_emoji")
    .setLabel("Button Emoji (optional)")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder("Unicode emoji or <:name:id>");

  const limitInput = new TextInputBuilder()
    .setCustomId("extra_button_limit")
    .setLabel("Max Clicks (optional)")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder("Example: 10");

  const requiredRolesInput = new TextInputBuilder()
    .setCustomId("extra_button_required_roles")
    .setLabel("Required Role IDs (optional)")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(false)
    .setPlaceholder("Role mention(s) or IDs, separated by spaces/commas");

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(labelInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(emojiInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(limitInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(requiredRolesInput),
  );

  return modal;
}

/**
 * @description Builds attendance setup container for interaction handling.
 * @param eventMessageId - Input event message id required to build the required output.
 * @param creatorUserId - Input creator user id required to build the required output.
 * @param config - Input config required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildAttendanceSetupContainer(
  eventMessageId: string,
  creatorUserId: string,
  config: AttendanceButtonConfig,
): ContainerBuilder {
  const safeConfig = getAttendanceButtonConfig(config);
  const statusLines = [
    `- ${safeConfig.attendLabel}: ${safeConfig.attendEnabled ? "Enabled" : "Disabled"}`,
    `- ${safeConfig.maybeLabel}: ${safeConfig.maybeEnabled ? "Enabled" : "Disabled"}`,
    `- ${safeConfig.unavailableLabel}: ${safeConfig.unavailableEnabled ? "Enabled" : "Disabled"}`,
  ].join("\n");
  const extraStatus = safeConfig.extraButtons.length
    ? safeConfig.extraButtons
      .map((button) => {
        const limitLabel = button.maxSelections ? ` | Limit: ${button.maxSelections}` : "";
        const rolesLabel = button.requiredRoleIds?.length
          ? ` | Roles: ${button.requiredRoleIds.map((roleId) => `<@&${roleId}>`).join(", ")}`
          : "";
        return `- ${button.label}: ${button.enabled ? "Enabled" : "Disabled"}${limitLabel}${rolesLabel}`;
      })
      .join("\n")
    : "- None";

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [
          "# Event Control Panel",
          `Only <@${creatorUserId}> can change these settings.`,
          `-# Edit the posted event message, customize labels/emojis, add/remove attendance buttons, create extra buttons (${safeConfig.extraButtons.length}/${MAX_EXTRA_ATTENDANCE_BUTTONS}), or delete the event.`,
          "",
          "## Current Status",
          statusLines,
          "",
          "## Extra Buttons",
          extraStatus,
        ].join("\n"),
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1))
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:edit_message:${eventMessageId}`)
          .setLabel("Edit Message")
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:delete_event:${eventMessageId}`)
          .setLabel("Delete Event")
          .setStyle(ButtonStyle.Danger),
      ),
    )
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:customize_labels:${eventMessageId}`)
          .setLabel("Edit Labels")
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:customize_emojis:${eventMessageId}`)
          .setLabel("Edit Emojis")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:add_more_buttons:${eventMessageId}`)
          .setLabel("Add More Buttons")
          .setStyle(ButtonStyle.Success)
          .setDisabled(safeConfig.extraButtons.length >= MAX_EXTRA_ATTENDANCE_BUTTONS),
      ),
    )
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:add_attend:${eventMessageId}`)
          .setLabel(`Add ${safeConfig.attendLabel}`)
          .setStyle(ButtonStyle.Success)
          .setDisabled(safeConfig.attendEnabled),
        new ButtonBuilder()
          .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:add_maybe:${eventMessageId}`)
          .setLabel(`Add ${safeConfig.maybeLabel}`)
          .setStyle(ButtonStyle.Success)
          .setDisabled(safeConfig.maybeEnabled),
        new ButtonBuilder()
          .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:add_unavailable:${eventMessageId}`)
          .setLabel(`Add ${safeConfig.unavailableLabel}`)
          .setStyle(ButtonStyle.Success)
          .setDisabled(safeConfig.unavailableEnabled),
      ),
    )
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:remove_attend:${eventMessageId}`)
          .setLabel(`Remove ${safeConfig.attendLabel}`)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(!safeConfig.attendEnabled),
        new ButtonBuilder()
          .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:remove_maybe:${eventMessageId}`)
          .setLabel(`Remove ${safeConfig.maybeLabel}`)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(!safeConfig.maybeEnabled),
        new ButtonBuilder()
          .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:remove_unavailable:${eventMessageId}`)
          .setLabel(`Remove ${safeConfig.unavailableLabel}`)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(!safeConfig.unavailableEnabled),
      ),
    );

  const extraControlButtons = safeConfig.extraButtons.map((button) => {
    const label = `${button.enabled ? "Disable" : "Enable"} ${button.label}`.slice(0, 80);
    return new ButtonBuilder()
      .setCustomId(`${EVENT_ATTENDANCE_PREFIX}:toggle_extra:${eventMessageId}:${button.id}`)
      .setLabel(label)
      .setStyle(button.enabled ? ButtonStyle.Secondary : ButtonStyle.Success);
  });

  for (let index = 0; index < extraControlButtons.length; index += 5) {
    container.addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        ...extraControlButtons.slice(index, index + 5),
      ),
    );
  }

  return container;
}

/**
 * @description Reads announcement content from message components for interaction handling.
 * @param message - Input message required to read source data.
 * @returns Returns the computed result for this routine.
 */
function readAnnouncementContentFromMessage(message: Message): string | null {
  const topLevel = (message as unknown as { components?: Array<{ components?: Array<{ content?: string }> }> })
    .components;
  if (!Array.isArray(topLevel)) return null;

  const contentBlocks: string[] = [];

  for (const entry of topLevel) {
    const children = entry?.components;
    if (!Array.isArray(children)) continue;

    for (const child of children) {
      const content = typeof child?.content === "string" ? child.content.trim() : "";
      if (!content) continue;

      if (content.startsWith("## Attendance")) {
        if (contentBlocks.length > 0) {
          return contentBlocks.join(`\n${EVENT_MESSAGE_SECTION_DIVIDER}\n`);
        }
        return null;
      }

      contentBlocks.push(content);
    }
  }

  if (contentBlocks.length === 0) return null;
  return contentBlocks.join(`\n${EVENT_MESSAGE_SECTION_DIVIDER}\n`);
}

/**
 * @description Resolves announcement content for interaction handling.
 * @param persistedContent - Input persisted content required to resolve runtime values.
 * @param message - Input message required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
export function resolveAttendanceAnnouncementContent(persistedContent: unknown, message: Message): string {
  if (typeof persistedContent === "string" && persistedContent.trim().length > 0) {
    return persistedContent;
  }

  const fromComponents = readAnnouncementContentFromMessage(message);
  if (fromComponents && fromComponents.trim().length > 0) {
    return fromComponents;
  }

  if (message.content.trim().length > 0) {
    return message.content;
  }

  return DEFAULT_ATTENDANCE_ANNOUNCEMENT;
}

/**
 * @description Resolves stored announcement content for interaction handling.
 * @param record - Input record required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
export function getStoredAttendanceAnnouncementContent(record?: Pick<AttendanceSetupRecord, "announcementContent">): string {
  if (typeof record?.announcementContent === "string" && record.announcementContent.trim().length > 0) {
    return record.announcementContent;
  }
  return DEFAULT_ATTENDANCE_ANNOUNCEMENT;
}

/**
 * @description Retrieves attendance setup record for interaction handling.
 * @param messageId - Input message id required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
async function getAttendanceSetupRecord(messageId: string): Promise<AttendanceSetupRecord | null> {
  return EventAttendanceModel.findOne({ messageId })
    .select(ATTENDANCE_SETUP_SELECT)
    .lean<AttendanceSetupRecord>()
    .exec();
}

/**
 * @description Resolves attendance setup context for interaction handling.
 * @param interaction - Input interaction required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolveAttendanceSetupContext(
  interaction: AttendanceSetupInteraction,
): { channelId?: string; setupThreadId?: string } {
  const channel = interaction.channel;
  if (
    channel &&
    "isThread" in channel &&
    typeof (channel as { isThread?: () => boolean }).isThread === "function" &&
    (channel as { isThread: () => boolean }).isThread()
  ) {
    const thread = channel as { id: string; parentId?: string | null };
    return {
      channelId: thread.parentId ?? undefined,
      setupThreadId: thread.id,
    };
  }

  return {
    channelId: interaction.channelId ?? undefined,
  };
}

/**
 * @description Resolves announcement content from message source for interaction handling.
 * @param client - Input client required to resolve runtime values.
 * @param channelId - Input channel id required to resolve runtime values.
 * @param messageId - Input message id required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
async function resolveAttendanceAnnouncementFromMessage(
  client: CustomClient,
  channelId: string | undefined,
  messageId: string,
): Promise<string> {
  if (!channelId) {
    return DEFAULT_ATTENDANCE_ANNOUNCEMENT;
  }

  const sourceChannel = await client.channels.fetch(channelId).catch(() => null);
  if (!sourceChannel || !sourceChannel.isTextBased() || !("messages" in sourceChannel)) {
    return DEFAULT_ATTENDANCE_ANNOUNCEMENT;
  }

  const sourceMessage = await sourceChannel.messages.fetch(messageId).catch(() => null);
  if (!sourceMessage) {
    return DEFAULT_ATTENDANCE_ANNOUNCEMENT;
  }

  return resolveAttendanceAnnouncementContent(undefined, sourceMessage);
}

/**
 * @description Ensures attendance setup record exists for interaction handling.
 * @param messageId - Input message id required to ensure required data.
 * @param interaction - Input interaction required to ensure required data.
 * @returns Returns the computed result for this routine.
 */
export async function ensureAttendanceSetupRecord(
  messageId: string,
  interaction: AttendanceSetupInteraction,
): Promise<AttendanceSetupRecord | null> {
  const existing = await getAttendanceSetupRecord(messageId);
  if (existing) {
    return existing;
  }

  const client = interaction.client as CustomClient;
  const setupContext = resolveAttendanceSetupContext(interaction);
  const announcementContent = await resolveAttendanceAnnouncementFromMessage(
    client,
    setupContext.channelId,
    messageId,
  );

  try {
    const state = await getAttendanceState(messageId);
    const parsedEventTimeUnix = parseEventTimeUnixFromAnnouncementContent(announcementContent);
    await persistAttendanceState(messageId, state, {
      guildId: interaction.guildId ?? undefined,
      channelId: setupContext.channelId,
      kind: "unknown",
      creatorUserId: interaction.user.id,
      announcementContent,
      setupThreadId: setupContext.setupThreadId,
      eventTimeUnix: parsedEventTimeUnix,
      buttonConfig: getDefaultAttendanceButtonConfig(),
    });
  } catch (err) {
    logger.warn("[EventFormatWizard] Failed to recreate missing attendance setup record", err);
  }

  const recreated = await getAttendanceSetupRecord(messageId);
  if (recreated) {
    return recreated;
  }

  logger.warn("[EventFormatWizard] Returning fallback attendance setup context", {
    messageId,
    guildId: interaction.guildId ?? undefined,
    channelId: setupContext.channelId,
  });

  const fallbackConfig = getDefaultAttendanceButtonConfig();
  return {
    creatorUserId: interaction.user.id,
    announcementContent,
    guildId: interaction.guildId ?? undefined,
    channelId: setupContext.channelId,
    kind: "unknown",
    setupThreadId: setupContext.setupThreadId,
    eventTimeUnix: parseEventTimeUnixFromAnnouncementContent(announcementContent),
    reminder15FallbackMessageIds: [],
    attendEnabled: fallbackConfig.attendEnabled,
    attendLabel: fallbackConfig.attendLabel,
    attendEmoji: fallbackConfig.attendEmoji,
    maybeEnabled: fallbackConfig.maybeEnabled,
    maybeLabel: fallbackConfig.maybeLabel,
    maybeEmoji: fallbackConfig.maybeEmoji,
    unavailableEnabled: fallbackConfig.unavailableEnabled,
    unavailableLabel: fallbackConfig.unavailableLabel,
    unavailableEmoji: fallbackConfig.unavailableEmoji,
  };
}

/**
 * @description Checks attendance setup permissions for interaction handling.
 * @param record - Input record required to evaluate the current condition.
 * @param userId - Input user id required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
export function canManageAttendanceSetup(record: AttendanceSetupRecord, userId: string): boolean {
  return !record.creatorUserId || record.creatorUserId === userId;
}

/**
 * @description Posts attendance setup thread for interaction handling.
 * @param eventMessage - Input event message required to send outgoing data.
 * @param creatorUserId - Input creator user id required to send outgoing data.
 * @param config - Input config required to build outgoing data.
 * @returns Resolves when the routine has finished.
 */
export async function postAttendanceSetupThread(
  eventMessage: Message,
  creatorUserId: string,
  config: AttendanceButtonConfig,
): Promise<string | undefined> {
  if (!eventMessage.inGuild()) return undefined;

  try {
    const parent = eventMessage.channel;
    if (!("threads" in parent) || !parent.threads?.create) {
      return undefined;
    }

    const thread = await (parent as any).threads.create({
      name: `event-control-${creatorUserId}`,
      autoArchiveDuration: 1440,
      type: ChannelType.PrivateThread,
      invitable: false,
      reason: "Event control panel",
    });

    await thread.members.add(creatorUserId).catch(() => null);

    await thread.send({
      flags: MessageFlagsBitField.Flags.IsComponentsV2,
      components: [buildAttendanceSetupContainer(eventMessage.id, creatorUserId, config)],
      allowedMentions: { parse: [] },
    });

    return thread.id;
  } catch (err) {
    logger.warn("[EventFormatWizard] Failed to create event control panel thread", err);
    return undefined;
  }
}

/**
 * @description Updates attendance message for interaction handling.
 * @param client - Input client required to update existing data.
 * @param messageId - Input message id required to update existing data.
 * @param state - Input state required to update existing data.
 * @param announcementContent - Input announcement content required to update existing data.
 * @param buttonConfig - Input button config required to update existing data.
 * @returns Completes after applying side effects for this routine.
 */
export async function updateAttendanceMessage(
  client: CustomClient,
  messageId: string,
  state: AttendanceState,
  announcementContent: string,
  buttonConfig: AttendanceButtonConfig,
): Promise<void> {
  const record = await EventAttendanceModel.findOne({ messageId })
    .select({ channelId: 1 })
    .lean();
  if (!record?.channelId) return;

  const channel = await client.channels.fetch(record.channelId).catch(() => null);
  if (!channel || !channel.isTextBased() || !("messages" in channel)) return;

  const message = await channel.messages.fetch(messageId).catch(() => null);
  if (!message) return;

  await message.edit({
    flags: MessageFlagsBitField.Flags.IsComponentsV2,
    components: [buildAttendanceMessageContainer(announcementContent, state, buttonConfig)],
    allowedMentions: buildAnnouncementAllowedMentions(announcementContent),
  });
}

/**
 * @description Deletes attendance persistence for an event message.
 * @param messageId - Input message id required to delete persisted data.
 * @returns Completes after applying side effects for this routine.
 */
export async function deleteAttendanceRecord(messageId: string): Promise<void> {
  attendanceState.delete(messageId);
  await EventAttendanceModel.deleteOne({ messageId }).exec();
}
