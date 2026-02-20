/**
 * @file src/interactions/eventFormatWizard/wizardCore.ts
 * @description Core state, parsing, and option helpers for event format wizard interactions.
 */
import { RepliableInteraction } from "discord.js";
import IConfig from "../../base/interfaces/IConfig";

const STATE_TTL_MS = 15 * 60 * 1000;
const DEFAULT_GENRES = ["Casual", "Semi-MilSim", "MilSim"];
const DEFAULT_STRICTNESS = ["Loose", "Moderate", "Strict"];
const wizardState = new Map<string, WizardState>();

export const TRAINING_MAP_LABEL = "Training Map";

export type WizardKind = "event" | "training" | "operation" | "request";

export type WizardState = {
  startedAt: number;
  kind: WizardKind;
  channelKey?: string;
  channelId?: string;
  coHostId?: string;
  coHostType?: "user" | "role";
  ping?: string;
  eventType?: string;
  genre?: string;
  strictness?: string;
  deploymentAor?: string;
  deploymentAo?: string;
  eventTimeUnix?: number;
};

export type SelectOption = { label: string; value: string };

export type ParsedDateTime = {
  day: number;
  month: number;
  year: number;
  hour: number;
  minute: number;
};

export type DateOrder = "DMY" | "MDY";

type PingRoleEntry = { label: string; roleId: string };

function toValue(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function buildOptions(labels: string[]): SelectOption[] {
  const used = new Set<string>();
  return labels
    .map((label) => label.trim())
    .filter(Boolean)
    .map((label) => {
      let value = toValue(label) || "option";
      let suffix = 1;
      while (used.has(value)) {
        suffix += 1;
        value = `${value}_${suffix}`;
      }
      used.add(value);
      return { label, value };
    });
}

function normalizePingRoles(value: unknown): PingRoleEntry[] {
  if (!Array.isArray(value)) return [];
  return value.filter((role): role is PingRoleEntry => Boolean(role?.label && role?.roleId));
}

function getConfiguredPingRoles(config: IConfig, kind?: WizardKind): PingRoleEntry[] {
  const raw = config.events?.pingRoles;

  if (Array.isArray(raw)) {
    return normalizePingRoles(raw);
  }

  if (!raw || typeof raw !== "object") {
    return [];
  }

  const record = raw as Record<string, unknown>;
  const global = normalizePingRoles(record.global ?? record.default);
  const kindRoles = kind ? normalizePingRoles(record[kind]) : [];

  return [...global, ...kindRoles];
}

function buildConfiguredPingOptions(config: IConfig, kind?: WizardKind): SelectOption[] {
  return getConfiguredPingRoles(config, kind).map((role) => ({
    label: role.label,
    value: role.roleId,
  }));
}

function dedupeOptions(options: SelectOption[]): SelectOption[] {
  const seen = new Set<string>();
  return options.filter((opt) => {
    if (!opt.value) return false;
    if (seen.has(opt.value)) return false;
    seen.add(opt.value);
    return true;
  });
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function resolveDayMonth(first: number, second: number, order: DateOrder): { day: number; month: number } | null {
  if (first > 12 && second <= 12) return { day: first, month: second };
  if (second > 12 && first <= 12) return { day: second, month: first };
  if (first > 12 || second > 12) return null;
  return order === "MDY" ? { day: second, month: first } : { day: first, month: second };
}

function parseDatePart(value: string, order: DateOrder): { day: number; month: number; year: number } | null {
  const match = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;

  const first = Number(match[1]);
  const second = Number(match[2]);
  const year = Number(match[3]);
  if (!Number.isFinite(first) || !Number.isFinite(second) || !Number.isFinite(year)) return null;

  const resolved = resolveDayMonth(first, second, order);
  if (!resolved) return null;

  const { day, month } = resolved;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;

  return { day, month, year };
}

function parseTimePart(value: string): { hour: number; minute: number } | null {
  const match = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  if (hour < 0 || hour > 23) return null;
  if (minute < 0 || minute > 59) return null;
  return { hour, minute };
}

export function toLabelMap(options: SelectOption[]): Record<string, string> {
  return Object.fromEntries(options.map((opt) => [opt.value, opt.label]));
}

export function getGenreOptions(config: IConfig): SelectOption[] {
  const list = config.events?.formatOptions?.genres ?? DEFAULT_GENRES;
  return buildOptions(list);
}

export function getStrictnessOptions(config: IConfig): SelectOption[] {
  const list = config.events?.formatOptions?.strictness ?? DEFAULT_STRICTNESS;
  return buildOptions(list);
}

export function getDateOrder(config: IConfig): DateOrder {
  const raw = config.events?.dateOrder?.toUpperCase();
  return raw === "MDY" ? "MDY" : "DMY";
}

export function getFreshState(userId: string, kind?: WizardKind): WizardState {
  const existing = wizardState.get(userId);
  if (
    existing &&
    Date.now() - existing.startedAt < STATE_TTL_MS &&
    (!kind || existing.kind === kind)
  ) {
    return existing;
  }

  const next: WizardState = {
    startedAt: Date.now(),
    kind: kind ?? "event",
  };
  wizardState.set(userId, next);
  return next;
}

export function getWizardState(userId: string): WizardState | undefined {
  return wizardState.get(userId);
}

export function setWizardState(userId: string, state: WizardState): void {
  wizardState.set(userId, state);
}

export function deleteWizardState(userId: string): void {
  wizardState.delete(userId);
}

export function buildPingOptions(config: IConfig, kind?: WizardKind): SelectOption[] {
  return dedupeOptions(buildConfiguredPingOptions(config, kind));
}

export function formatPing(value: string | undefined): string {
  if (!value) return "TBA";
  if (/^\d{17,}$/.test(value)) return `<@&${value}>`;
  return value;
}

export function getPingRoleId(value: string | undefined): string | null {
  if (!value) return null;
  return /^\d{17,}$/.test(value) ? value : null;
}

export function formatDeployment(aor?: string, ao?: string): string {
  if (!aor && !ao) return "TBA";
  const safeAor = aor?.trim() || "TBA";
  const safeAo = ao?.trim() || "TBA";
  return `AOR: ${safeAor} \n AO: ${safeAo}`;
}

export function parseDateTime(input: string, order: DateOrder): ParsedDateTime | null {
  const parts = input.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return null;

  const datePart = parts.find((part) => /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(part));
  const timePart = parts.find((part) => /^\d{1,2}:\d{2}$/.test(part));
  if (!datePart || !timePart) return null;

  const date = parseDatePart(datePart, order);
  const time = parseTimePart(timePart);
  if (!date || !time) return null;

  return { ...date, ...time };
}

export function toUnixTimestamp(dateTime: ParsedDateTime, offsetMinutes: number): number | null {
  const utcMs =
    Date.UTC(
      dateTime.year,
      dateTime.month - 1,
      dateTime.day,
      dateTime.hour,
      dateTime.minute,
    ) - offsetMinutes * 60 * 1000;
  if (!Number.isFinite(utcMs)) return null;
  return Math.floor(utcMs / 1000);
}

export function formatEventTime(unix: number | undefined): string {
  if (!unix) return "TBA";
  return `<t:${unix}:F> or <t:${unix}:R>`;
}

export function autoDeleteReply(interaction: RepliableInteraction, delayMs = 5000): void {
  setTimeout(() => {
    if (!interaction.deferred && !interaction.replied) return;
    interaction.deleteReply().catch(() => null);
  }, delayMs);
}

export function getQuickFillHeaderLines(kind: WizardKind): string[] {
  switch (kind) {
    case "training":
      return [
        "# Training Format Quick Fill",
        "-# Fill in the fields below. Set time, then open the details form.",
      ];
    case "operation":
      return [
        "# Operation Format Quick Fill",
        "-# Fill in the fields below, then open details to post the announcement.",
      ];
    case "request":
      return [
        "# Event Request Quick Fill",
        "-# Fill in event type, genre, strictness, and time, then add notes.",
      ];
    default:
      return [
        "# Event Format Quick Fill",
        "-# Fill in the fields below, then open details to post the announcement.",
      ];
  }
}

export function getDetailsFieldConfig(
  kind: WizardKind,
): { buttonLabel: string; fieldLabel: string; fieldHint: string } {
  if (kind === "request") {
    return {
      buttonLabel: "Add Notes",
      fieldLabel: "Notes",
      fieldHint: "Add any extra notes once required fields are set.",
    };
  }

  return {
    buttonLabel: "Open Details",
    fieldLabel: "Details",
    fieldHint: "Open the details form once required fields are set.",
  };
}

export function getTimeFieldHint(kind: WizardKind): string {
  if (kind === "request") {
    return "Set the preferred time (uses your saved timezone if available).";
  }
  return "Set the deployment time and timezone.";
}

export function getQuickFillFooterText(kind: WizardKind): string {
  if (kind === "request") {
    return "-# After required fields are set, add notes to post the request.";
  }
  return "-# After required fields are set, open details to post the message.";
}
