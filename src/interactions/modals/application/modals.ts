/**
 * @file src/interactions/modals/application/modals.ts
 * @description Defines interaction handling for modals, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { ModalBuilder, TextInputBuilder, TextInputStyle } from "discord.js";
import { ApplicationKind, APPLICATION_MODAL_IDS, FIELD_IDS } from "./constants";
import { buildTextRow } from "./helpers";

type EnlistmentModalOptions = {
  includeTimezone?: boolean;
};

/**
 * @description Builds enlistment modal for interaction handling.
 * @param options - Input options required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildEnlistmentModal(options: EnlistmentModalOptions = {}): ModalBuilder {
  const includeTimezone = options.includeTimezone !== false;
  const usernameInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.username)
    .setLabel("Roblox Username")
    .setStyle(TextInputStyle.Short)
    .setMinLength(3)
    .setMaxLength(20)
    .setPlaceholder("Exact Roblox username")
    .setRequired(true);

  const timezoneInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.timezone)
    .setLabel("Timezone")
    .setPlaceholder("Example: EST / CET / GMT+1")
    .setStyle(TextInputStyle.Short)
    .setRequired(true);

  const ageInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.age)
    .setLabel("Age")
    .setPlaceholder("Example: 16")
    .setStyle(TextInputStyle.Short)
    .setRequired(true);

  const starsInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.stars)
    .setLabel("Levels (optional)")
    .setPlaceholder("List your level if applicable")
    .setStyle(TextInputStyle.Short)
    .setRequired(false);

  const experienceInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.experience)
    .setLabel("Past faction & extra notes (optional)")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(false);

  const rows = [
    buildTextRow(usernameInput),
    ...(includeTimezone ? [buildTextRow(timezoneInput)] : []),
    buildTextRow(ageInput),
    buildTextRow(starsInput),
    buildTextRow(experienceInput),
  ];

  const modal = new ModalBuilder()
    .setCustomId(APPLICATION_MODAL_IDS.enlist)
    .setTitle("TF-A Enlistment Application")
    .addComponents(...rows);

  return modal;
}

/**
 * @description Builds allied modal for interaction handling.
 * @returns Returns the computed result for this routine.
 */
function buildAlliedModal(): ModalBuilder {
  const usernameInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.username)
    .setLabel("Roblox Username")
    .setStyle(TextInputStyle.Short)
    .setPlaceholder("Exact Roblox username")
    .setRequired(true);

  const factionInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.factionName)
    .setLabel("Faction Name")
    .setStyle(TextInputStyle.Short)
    .setPlaceholder("Example: CJTF-R")
    .setRequired(true);

  const roleInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.factionRole)
    .setLabel("Are you a member, officer, or leader?")
    .setStyle(TextInputStyle.Short)
    .setPlaceholder("Member / Officer / Leader")
    .setRequired(true);

  const notesInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.alliedNotes)
    .setLabel("Additional context (optional)")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(false);

  return new ModalBuilder()
    .setCustomId(APPLICATION_MODAL_IDS.allied)
    .setTitle("Allied / Affiliate Application")
    .addComponents(
      buildTextRow(usernameInput),
      buildTextRow(factionInput),
      buildTextRow(roleInput),
      buildTextRow(notesInput),
    );
}

/**
 * @description Builds guest modal for interaction handling.
 * @returns Returns the computed result for this routine.
 */
function buildGuestModal(): ModalBuilder {
  const usernameInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.username)
    .setLabel("Roblox Username")
    .setStyle(TextInputStyle.Short)
    .setPlaceholder("Exact Roblox username")
    .setRequired(true);

  const reasonInput = new TextInputBuilder()
    .setCustomId(FIELD_IDS.guestReason)
    .setLabel("Why would you like guest access?")
    .setStyle(TextInputStyle.Paragraph)
    .setPlaceholder("Share a quick note for staff")
    .setRequired(true);

  return new ModalBuilder()
    .setCustomId(APPLICATION_MODAL_IDS.guest)
    .setTitle("Guest Access Request")
    .addComponents(buildTextRow(usernameInput), buildTextRow(reasonInput));
}

/**
 * @description Builds application modal for interaction handling.
 * @param kind - Input kind required to build the required output.
 * @param options - Input options required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildApplicationModal(
  kind: ApplicationKind,
  options?: EnlistmentModalOptions,
): ModalBuilder {
  switch (kind) {
    case "allied":
      return buildAlliedModal();
    case "guest":
      return buildGuestModal();
    default:
      return buildEnlistmentModal(options);
  }
}
