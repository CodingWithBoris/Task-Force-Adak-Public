/**
 * @file src/interactions/modals/application/constants.ts
 * @description Defines interaction handling for constants, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { ButtonInteraction, ModalSubmitInteraction } from "discord.js";

export type ApplicationKind = "enlist" | "allied" | "guest";

export const APPLICATION_BUTTON_IDS: Record<ApplicationKind, string> = {
  enlist: "application_apply_enlist",
  allied: "application_apply_allied",
  guest: "application_apply_guest",
};

export const APPLICATION_MODAL_IDS: Record<ApplicationKind, string> = {
  enlist: "application_modal_enlist",
  allied: "application_modal_allied",
  guest: "application_modal_guest",
};

export const APPLICATION_ASSIGN_PREFIX = "application_assign";
export const APPLICATION_ASSIGN_SELECT_PREFIX = "application_assign_select";

export const FIELD_IDS = {
  username: "app_username",
  timezone: "app_timezone",
  age: "app_age",
  stars: "app_stars",
  experience: "app_experience",
  factionName: "app_faction_name",
  factionRole: "app_faction_role",
  guestReason: "app_guest_reason",
  alliedNotes: "app_allied_notes",
} as const;

export type AssignmentRoleKey = "guest" | "allied_fl" | "affiliated_fl" | "fr" | "afm";

export const ROLE_ASSIGNMENT_METADATA: Record<AssignmentRoleKey, { label: string; rankKey: string }> = {
  guest: { label: "Approve Guest", rankKey: "G" },
  allied_fl: { label: "Allied Faction Leader", rankKey: "Allied FL" },
  affiliated_fl: { label: "Affiliated Faction Leader", rankKey: "Affialiated FL" },
  fr: { label: "Allied Faction Representative", rankKey: "FR" },
  afm: { label: "Allied/Affiliated Member", rankKey: "AFM" },
};

export const ASSIGNMENT_SETS: Record<Exclude<ApplicationKind, "enlist">, AssignmentRoleKey[]> = {
  allied: ["allied_fl", "fr", "affiliated_fl", "afm"],
  guest: ["guest"],
};

const BUTTON_KIND_LOOKUP = Object.entries(APPLICATION_BUTTON_IDS).reduce<Record<string, ApplicationKind>>(
  (acc, [kind, id]) => {
    acc[id] = kind as ApplicationKind;
    return acc;
  },
  {},
);

const MODAL_KIND_LOOKUP = Object.entries(APPLICATION_MODAL_IDS).reduce<Record<string, ApplicationKind>>(
  (acc, [kind, id]) => {
    acc[id] = kind as ApplicationKind;
    return acc;
  },
  {},
);

/**
 * @description Retrieves application kind from button for interaction handling.
 * @param interaction - Input interaction required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getApplicationKindFromButton(interaction: ButtonInteraction): ApplicationKind | null {
  return BUTTON_KIND_LOOKUP[interaction.customId] ?? null;
}

/**
 * @description Retrieves application kind from modal for interaction handling.
 * @param interaction - Input interaction required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getApplicationKindFromModal(interaction: ModalSubmitInteraction): ApplicationKind | null {
  return MODAL_KIND_LOOKUP[interaction.customId] ?? null;
}
