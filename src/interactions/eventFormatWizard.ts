/**
 * @file src/interactions/eventFormatWizard.ts
 * @description Defines interaction handling for event format wizard, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  ContainerBuilder,
  MessageFlagsBitField,
  ModalBuilder,
  MentionableSelectMenuBuilder,
  MentionableSelectMenuInteraction,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuInteraction,
  UserSelectMenuInteraction,
  ModalSubmitInteraction,
} from "discord.js";
import CustomClient from "../base/classes/CustomClient";
import IConfig from "../base/interfaces/IConfig";
import RosterEntryModel from "../base/schemas/RosterEntry";
import UserTimezoneModel from "../base/schemas/UserTimezone";
import { normalizeTimezoneLabel, parseTimezoneOffset } from "../utils/timezone";
import logger from "../utils/logger";
import { getLoreOpsRoleIds } from "../utils/loreOps";
import { buildGoogleCalendarTemplateUrl } from "../utils/googleCalendar";
import {
  DateOrder,
  SelectOption,
  TRAINING_MAP_LABEL,
  WizardKind,
  WizardState,
  autoDeleteReply,
  buildPingOptions,
  deleteWizardState,
  formatDeployment,
  formatEventTime,
  formatPing,
  getDateOrder,
  getDetailsFieldConfig,
  getFreshState,
  getGenreOptions,
  getPingRoleId,
  getQuickFillFooterText,
  getQuickFillHeaderLines,
  getStrictnessOptions,
  getTimeFieldHint,
  getWizardState,
  parseDateTime,
  setWizardState,
  toLabelMap,
  toUnixTimestamp,
} from "./eventFormatWizard/wizardCore";
import {
  AttendanceButtonConfig,
  AttendanceState,
  MAX_EXTRA_ATTENDANCE_BUTTONS,
  buildAttendanceMessageContainer,
  cacheAttendanceState,
  createExtraAttendanceButton,
  createEmptyAttendanceState,
  getDefaultAttendanceButtonConfig,
  getAttendanceButtonConfig,
  parseButtonEmoji,
  parseRequiredRoleIdsInput,
  persistAttendanceState,
  postAttendanceSetupThread,
  sanitizeButtonEmoji,
} from "./eventFormatWizard/attendanceHelpers";
import {
  EVENT_MESSAGE_SECTION_DIVIDER as DEFAULT_EVENT_MESSAGE_SECTION_DIVIDER,
  EVENT_MESSAGE_SEPARATOR_TOKENS,
} from "./eventFormatWizard/messageSeparators";

export const EVENT_FORMAT_WIZARD_PREFIX = "event_format_wizard";
export const EVENT_FORMAT_WIZARD_MODAL_PREFIX = "event_format_wizard_modal";
export const EVENT_FORMAT_WIZARD_TIME_MODAL_PREFIX = "event_format_wizard_time_modal";
export const EVENT_FORMAT_WIZARD_FIELD_MODAL_PREFIX = "event_format_wizard_field_modal";
export const EVENT_MESSAGE_SEPARATORS = EVENT_MESSAGE_SEPARATOR_TOKENS;
export const EVENT_MESSAGE_SECTION_DIVIDER_SMALL_VISIBLE =
  EVENT_MESSAGE_SEPARATORS.SMALL_VISIBLE;
export const EVENT_MESSAGE_SECTION_DIVIDER_BIG_VISIBLE =
  EVENT_MESSAGE_SEPARATORS.BIG_VISIBLE;
export const EVENT_MESSAGE_SECTION_DIVIDER_SMALL_INVISIBLE =
  EVENT_MESSAGE_SEPARATORS.SMALL_INVISIBLE;
export const EVENT_MESSAGE_SECTION_DIVIDER_BIG_INVISIBLE =
  EVENT_MESSAGE_SEPARATORS.BIG_INVISIBLE;
export const SEP_SMALL_VISIBLE = EVENT_MESSAGE_SECTION_DIVIDER_SMALL_VISIBLE;
export const SEP_BIG_VISIBLE = EVENT_MESSAGE_SECTION_DIVIDER_BIG_VISIBLE;
export const SEP_SMALL_INVISIBLE = EVENT_MESSAGE_SECTION_DIVIDER_SMALL_INVISIBLE;
export const SEP_BIG_INVISIBLE = EVENT_MESSAGE_SECTION_DIVIDER_BIG_INVISIBLE;
// Quick use in output arrays:
// SEP_SMALL_VISIBLE, SEP_BIG_VISIBLE, SEP_SMALL_INVISIBLE, SEP_BIG_INVISIBLE
const EVENT_MESSAGE_SECTION_DIVIDER = DEFAULT_EVENT_MESSAGE_SECTION_DIVIDER;
const QUICK_FILL_DRAFT_TTL_MS = 15 * 60 * 1000;
const QUICK_FILL_CUSTOM_BUTTON_MODAL_MODE = "custom_button";
const QUICK_FILL_CUSTOM_ASK_YES_ACTION = "custom_response_yes";
const QUICK_FILL_CUSTOM_ASK_NO_ACTION = "custom_response_no";
const QUICK_FILL_CUSTOM_ADD_ACTION = "custom_response_add";
const QUICK_FILL_CUSTOM_POST_ACTION = "custom_response_post";
const QUICK_FILL_CUSTOM_CANCEL_ACTION = "custom_response_cancel";

type PendingQuickFillPost = {
  createdAt: number;
  channelId: string;
  guildId?: string;
  kind: WizardKind;
  creatorUserId: string;
  announcementContent: string;
  pingRoleId: string | null;
  eventTimeUnix?: number;
  buttonConfig: AttendanceButtonConfig;
};

const quickFillPendingPosts = new Map<string, PendingQuickFillPost>();

/**
 * @description Stores pending quick-fill post draft for interaction handling.
 * @param userId - Input user id required to store runtime values.
 * @param draft - Input draft required to store runtime values.
 * @returns Completes after applying side effects for this routine.
 */
function setPendingQuickFillPost(userId: string, draft: Omit<PendingQuickFillPost, "createdAt">): void {
  quickFillPendingPosts.set(userId, {
    ...draft,
    createdAt: Date.now(),
  });
}

/**
 * @description Retrieves pending quick-fill post draft for interaction handling.
 * @param userId - Input user id required to retrieve runtime values.
 * @returns Returns the computed result for this routine.
 */
function getPendingQuickFillPost(userId: string): PendingQuickFillPost | null {
  const draft = quickFillPendingPosts.get(userId);
  if (!draft) return null;
  if (Date.now() - draft.createdAt > QUICK_FILL_DRAFT_TTL_MS) {
    quickFillPendingPosts.delete(userId);
    return null;
  }
  return draft;
}

/**
 * @description Clears pending quick-fill post draft for interaction handling.
 * @param userId - Input user id required to clear runtime values.
 * @returns Completes after applying side effects for this routine.
 */
function clearPendingQuickFillPost(userId: string): void {
  quickFillPendingPosts.delete(userId);
}

/**
 * @description Starts event format wizard for interaction handling.
 * @param userId - Input user id required to start the workflow.
 * @param config - Input config required to start the workflow.
 * @param kind - Input kind required to start the workflow.
 * @param context - Input context required to start the workflow.
 * @returns Returns the computed result for this routine.
 */
export function startEventFormatWizard(
  userId: string,
  config: IConfig,
  kind: WizardKind = "event",
  context?: { channelKey?: string; channelId?: string },
) {
  const state: WizardState = {
    startedAt: Date.now(),
    kind,
    channelKey: context?.channelKey,
    channelId: context?.channelId,
  };
  setWizardState(userId, state);
  return buildEventFormatWizardContainer(config, kind, state);
}

/**
 * @description Builds event format wizard container for interaction handling.
 * @param config - Input config required to build the required output.
 * @param kind - Input kind required to build the required output.
 * @param state - Input state required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildEventFormatWizardContainer(
  config: IConfig,
  kind: WizardKind,
  state?: WizardState,
): ContainerBuilder {
  const container = new ContainerBuilder();
  const header = new TextDisplayBuilder().setContent(getQuickFillHeaderLines(kind).join("\n"));

  const separator = () => new SeparatorBuilder().setDivider(true).setSpacing(1);

  const pingOptions = buildPingOptions(config, kind);
  const pingSelect = new StringSelectMenuBuilder()
    .setCustomId(`${EVENT_FORMAT_WIZARD_PREFIX}:ping`)
    .setPlaceholder(pingOptions.length ? "Select ping target" : "No ping options configured")
    .setDisabled(!pingOptions.length);
  if (pingOptions.length) {
    pingSelect.addOptions(pingOptions);
  } else {
    pingSelect.addOptions({ label: "No ping options configured", value: "no_ping_config" });
  }

  const coHostRow = new ActionRowBuilder<MentionableSelectMenuBuilder>().addComponents(
    new MentionableSelectMenuBuilder()
      .setCustomId(`${EVENT_FORMAT_WIZARD_PREFIX}:cohost`)
      .setPlaceholder(kind === "event" ? "Select co-host (Lore/Operations)" : "Select co-host (optional)")
      .setMinValues(0)
      .setMaxValues(1),
  );

  const pingRow = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
    pingSelect,
  );

  const typeRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${EVENT_FORMAT_WIZARD_PREFIX}:type_input`)
      .setLabel(state?.eventType ? "Edit Event Type" : "Set Event Type")
      .setStyle(ButtonStyle.Secondary),
  );

  const deploymentRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${EVENT_FORMAT_WIZARD_PREFIX}:deployment`)
      .setLabel(state?.deploymentAor || state?.deploymentAo ? "Edit AOR/AO" : "Set AOR/AO")
      .setStyle(ButtonStyle.Secondary),
  );

  const timeRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${EVENT_FORMAT_WIZARD_PREFIX}:time`)
      .setLabel("Set Time")
      .setStyle(ButtonStyle.Secondary),
  );

  const detailsConfig = getDetailsFieldConfig(kind);
  const detailsRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`${EVENT_FORMAT_WIZARD_PREFIX}:details`)
      .setLabel(detailsConfig.buttonLabel)
      .setStyle(ButtonStyle.Primary),
  );

  container.addTextDisplayComponents(header).addSeparatorComponents(separator());

  if (kind !== "request") {
    const coHostHint = kind === "event"
      ? "Pick a Lore/Operations co-host (optional)."
      : "Pick a co-host (optional).";
    addField(container, "Co-Host", coHostHint, coHostRow);
    const pingHint = pingOptions.length
      ? "Who should be pinged for this? (from events.pingRoles in config)"
      : "No ping options configured in events.pingRoles.";
    addField(container, "Ping", pingHint, pingRow);
  }

  if (kind === "event" || kind === "request") {
    const genreRow = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`${EVENT_FORMAT_WIZARD_PREFIX}:genre`)
        .setPlaceholder("Select genre")
        .addOptions(getGenreOptions(config)),
    );

    const strictnessRow = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`${EVENT_FORMAT_WIZARD_PREFIX}:strictness`)
        .setPlaceholder("Select strictness")
        .addOptions(getStrictnessOptions(config)),
    );

    const eventTypeHint = state?.eventType
      ? `Current: ${state.eventType}`
      : "Write any custom event type (Patrol, Convoy, Raid, etc.).";
    addField(container, "Event Type", eventTypeHint, typeRow);
    addField(container, "Genre", "Casual, Semi-MilSim, or MilSim.", genreRow);
    addField(container, "Strictness", "Set the strictness level (Loose to Strict).", strictnessRow);
  }

  if (kind === "event" || kind === "operation") {
    const deploymentHint = `Current: ${formatDeployment(state?.deploymentAor, state?.deploymentAo)}`;
    addField(container, "Deployment (AOR/AO)", deploymentHint, deploymentRow);
  }

  addField(container, "Time", getTimeFieldHint(kind), timeRow);
  addField(container, detailsConfig.fieldLabel, detailsConfig.fieldHint, detailsRow);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(getQuickFillFooterText(kind)));

  return container;
}

/**
 * @description Resolves stored timezone for interaction handling.
 * @param userId - Input user id required to resolve runtime values.
 * @returns Resolves when the routine has finished.
 */
async function resolveStoredTimezone(userId: string): Promise<{ label: string; offsetMinutes: number } | null> {
  const rosterEntry = await RosterEntryModel.findOne({ discordId: userId })
    .select({ timezone: 1, timezoneOffsetMinutes: 1 })
    .lean();
  if (rosterEntry?.timezone) {
    const offsetMinutes =
      typeof rosterEntry.timezoneOffsetMinutes === "number"
        ? rosterEntry.timezoneOffsetMinutes
        : parseTimezoneOffset(rosterEntry.timezone);
    if (offsetMinutes !== null) {
      return { label: rosterEntry.timezone, offsetMinutes };
    }
  }

  const saved = await UserTimezoneModel.findOne({ discordId: userId })
    .select({ timezone: 1, timezoneOffsetMinutes: 1 })
    .lean();
  if (!saved?.timezone) return null;
  const offsetMinutes =
    typeof saved.timezoneOffsetMinutes === "number"
      ? saved.timezoneOffsetMinutes
      : parseTimezoneOffset(saved.timezone);
  if (offsetMinutes === null) return null;
  return { label: saved.timezone, offsetMinutes };
}

type EventTimeModalOptions = {
  includeTimezone?: boolean;
};

/**
 * @description Builds event time modal for interaction handling.
 * @param userId - Input user id required to build the required output.
 * @param kind - Input kind required to build the required output.
 * @param options - Input options required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildEventTimeModal(
  userId: string,
  kind: WizardKind,
  options: EventTimeModalOptions = {},
): ModalBuilder {
  const includeTimezone = options.includeTimezone !== false;
  const modal = new ModalBuilder()
    .setCustomId(`${EVENT_FORMAT_WIZARD_TIME_MODAL_PREFIX}:${userId}`)
    .setTitle(
      kind === "training"
        ? "Training Time"
        : kind === "operation"
          ? "Operation Time"
          : kind === "request"
            ? "Request Time"
            : "Event Time"
    );

  const timezone = new TextInputBuilder()
    .setCustomId("timezone")
    .setLabel("Timezone")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setPlaceholder("EST / CET / GMT+1 / UTC-6");

  const timeDmy = new TextInputBuilder()
    .setCustomId("datetime_dmy")
    .setLabel("Time (DD/MM/YYYY HH:MM)")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder("02/02/2026 19:30 or 19:30 02/02/2026");

  const timeMdy = new TextInputBuilder()
    .setCustomId("datetime_mdy")
    .setLabel("Time (MM/DD/YYYY HH:MM)")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setPlaceholder("02/02/2026 19:30 or 19:30 02/02/2026");

  const rows: Array<ActionRowBuilder<TextInputBuilder>> = [];
  if (includeTimezone) {
    rows.push(new ActionRowBuilder<TextInputBuilder>().addComponents(timezone));
  }
  rows.push(
    new ActionRowBuilder<TextInputBuilder>().addComponents(timeDmy),
    new ActionRowBuilder<TextInputBuilder>().addComponents(timeMdy),
  );

  modal.addComponents(...rows);

  return modal;
}

/**
 * @description Builds event time modal with timezone for interaction handling.
 * @param userId - Input user id required to build the required output.
 * @param kind - Input kind required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildEventTimeModalWithTimezone(userId: string, kind: WizardKind): ModalBuilder {
  return buildEventTimeModal(userId, kind, { includeTimezone: true });
}

/**
 * @description Builds event time modal no timezone for interaction handling.
 * @param userId - Input user id required to build the required output.
 * @param kind - Input kind required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildEventTimeModalNoTimezone(userId: string, kind: WizardKind): ModalBuilder {
  return buildEventTimeModal(userId, kind, { includeTimezone: false });
}

/**
 * @description Builds event type modal for interaction handling.
 * @param userId - Input user id required to build the required output.
 * @param current - Input current required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildEventTypeModal(userId: string, current?: string): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId(`${EVENT_FORMAT_WIZARD_FIELD_MODAL_PREFIX}:${userId}:event_type`)
    .setTitle("Event Type");

  const eventType = new TextInputBuilder()
    .setCustomId("event_type")
    .setLabel("Event Type")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setPlaceholder("Patrol, Convoy, Raid, Training, etc.");

  if (current?.trim()) {
    eventType.setValue(current.trim().slice(0, 100));
  }

  modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(eventType));
  return modal;
}

/**
 * @description Builds deployment modal for interaction handling.
 * @param userId - Input user id required to build the required output.
 * @param aorCurrent - Input aor current required to build the required output.
 * @param aoCurrent - Input ao current required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildDeploymentModal(userId: string, aorCurrent?: string, aoCurrent?: string): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId(`${EVENT_FORMAT_WIZARD_FIELD_MODAL_PREFIX}:${userId}:deployment`)
    .setTitle("Deployment (AOR / AO)");

  const aor = new TextInputBuilder()
    .setCustomId("deployment_aor")
    .setLabel("AOR")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setPlaceholder("Area of Responsibility");

  const ao = new TextInputBuilder()
    .setCustomId("deployment_ao")
    .setLabel("AO")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setPlaceholder("Area of Operations");

  if (aorCurrent?.trim()) {
    aor.setValue(aorCurrent.trim().slice(0, 100));
  }
  if (aoCurrent?.trim()) {
    ao.setValue(aoCurrent.trim().slice(0, 100));
  }

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(aor),
    new ActionRowBuilder<TextInputBuilder>().addComponents(ao),
  );
  return modal;
}

/**
 * @description Builds custom response yes/no prompt container for interaction handling.
 * @returns Returns the computed result for this routine.
 */
function buildCustomResponsePromptContainer(): ContainerBuilder {
  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [
          "# Custom Responses",
          "Do you want to add custom response buttons before posting?",
          "-# Choose **No, Post Now** to publish with default attendance buttons.",
        ].join("\n"),
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1))
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${EVENT_FORMAT_WIZARD_PREFIX}:${QUICK_FILL_CUSTOM_ASK_YES_ACTION}`)
          .setLabel("Yes, Add Custom Responses")
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(`${EVENT_FORMAT_WIZARD_PREFIX}:${QUICK_FILL_CUSTOM_ASK_NO_ACTION}`)
          .setLabel("No, Post Now")
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`${EVENT_FORMAT_WIZARD_PREFIX}:${QUICK_FILL_CUSTOM_CANCEL_ACTION}`)
          .setLabel("Cancel")
          .setStyle(ButtonStyle.Secondary),
      ),
    );
}

/**
 * @description Builds custom response setup container for interaction handling.
 * @param config - Input config required to build outgoing data.
 * @returns Returns the computed result for this routine.
 */
function buildCustomResponseSetupContainer(config: AttendanceButtonConfig): ContainerBuilder {
  const safeConfig = getAttendanceButtonConfig(config);
  const extraLines = safeConfig.extraButtons.length
    ? safeConfig.extraButtons.map((button, index) => {
      const emoji = button.emoji ? `${button.emoji} ` : "";
      const limit = button.maxSelections ? ` | limit: ${button.maxSelections}` : "";
      const roles = button.requiredRoleIds?.length ? ` | roles: ${button.requiredRoleIds.length}` : "";
      return `${index + 1}. ${emoji}${button.label}${limit}${roles}`;
    }).join("\n")
    : "None yet.";

  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        [
          "# Custom Responses Setup",
          `Custom buttons: ${safeConfig.extraButtons.length}/${MAX_EXTRA_ATTENDANCE_BUTTONS}`,
          "",
          "## Current Buttons",
          extraLines,
          "",
          "-# Add button details one at a time, then post when ready.",
        ].join("\n"),
      ),
    )
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1))
    .addActionRowComponents(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`${EVENT_FORMAT_WIZARD_PREFIX}:${QUICK_FILL_CUSTOM_ADD_ACTION}`)
          .setLabel("Add Custom Button")
          .setStyle(ButtonStyle.Primary)
          .setDisabled(safeConfig.extraButtons.length >= MAX_EXTRA_ATTENDANCE_BUTTONS),
        new ButtonBuilder()
          .setCustomId(`${EVENT_FORMAT_WIZARD_PREFIX}:${QUICK_FILL_CUSTOM_POST_ACTION}`)
          .setLabel("Post Announcement")
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`${EVENT_FORMAT_WIZARD_PREFIX}:${QUICK_FILL_CUSTOM_CANCEL_ACTION}`)
          .setLabel("Cancel")
          .setStyle(ButtonStyle.Secondary),
      ),
    );
}

/**
 * @description Builds custom response add-button modal for interaction handling.
 * @param userId - Input user id required to build outgoing data.
 * @returns Returns the computed result for this routine.
 */
function buildQuickFillCustomButtonModal(userId: string): ModalBuilder {
  const modal = new ModalBuilder()
    .setCustomId(
      `${EVENT_FORMAT_WIZARD_MODAL_PREFIX}:${userId}:${QUICK_FILL_CUSTOM_BUTTON_MODAL_MODE}`,
    )
    .setTitle("Add Custom Response Button");

  const labelInput = new TextInputBuilder()
    .setCustomId("extra_button_label")
    .setLabel("Button Label")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(80)
    .setPlaceholder("Example: Reserve Squad");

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
 * @description Posts prepared quick-fill announcement draft for interaction handling.
 * @param interaction - Input interaction required to post outgoing data.
 * @param draft - Input draft required to post outgoing data.
 * @returns Returns the computed result for this routine.
 */
async function postPreparedQuickFillAnnouncement(
  interaction: ButtonInteraction | ModalSubmitInteraction,
  draft: PendingQuickFillPost,
): Promise<{ messageUrl: string; setupThreadId?: string }> {
  const client = interaction.client as CustomClient;
  const draftChannel = await client.channels.fetch(draft.channelId).catch(() => null);
  if (!draftChannel || !draftChannel.isTextBased() || !("send" in draftChannel)) {
    throw new Error("Could not post in the original channel.");
  }

  const emptyAttendance: AttendanceState = createEmptyAttendanceState();
  const payload: {
    flags: number;
    components: [ContainerBuilder];
    allowedMentions: { parse: []; roles?: string[] };
  } = {
    flags: MessageFlagsBitField.Flags.IsComponentsV2,
    components: [
      buildAttendanceMessageContainer(
        draft.announcementContent,
        emptyAttendance,
        draft.buttonConfig,
      ),
    ],
    allowedMentions: draft.pingRoleId ? { parse: [], roles: [draft.pingRoleId] } : { parse: [] },
  };

  const posted = await draftChannel.send(payload);
  cacheAttendanceState(posted.id, emptyAttendance);

  const setupThreadId = await postAttendanceSetupThread(
    posted,
    draft.creatorUserId,
    draft.buttonConfig,
  );

  try {
    await persistAttendanceState(posted.id, emptyAttendance, {
      guildId: posted.guildId ?? draft.guildId ?? interaction.guildId ?? undefined,
      channelId: posted.channelId,
      kind: draft.kind,
      creatorUserId: draft.creatorUserId,
      announcementContent: draft.announcementContent,
      setupThreadId,
      eventTimeUnix: draft.eventTimeUnix,
      reminder15SentAt: null,
      buttonConfig: draft.buttonConfig,
    });
  } catch (err) {
    logger.warn("[EventFormatWizard] Failed to persist initial attendance state", err);
  }

  return { messageUrl: posted.url, setupThreadId: setupThreadId ?? undefined };
}

/**
 * @description Adds field for interaction handling.
 * @param container - Input container required to add new entries.
 * @param title - Input title required to add new entries.
 * @param hint - Input hint required to add new entries.
 * @param row - Input row required to add new entries.
 * @returns Returns the computed result for this routine.
 */
function addField(
  container: ContainerBuilder,
  title: string,
  hint: string,
  row: ActionRowBuilder<any>,
) {
  const label = new TextDisplayBuilder().setContent(`**${title}**\n-# ${hint}`);
  container
    .addTextDisplayComponents(label)
    .addActionRowComponents(row)
    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(1));
}

/**
 * @description Handles event format wizard button for interaction handling.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleEventFormatWizardButton(
  interaction: ButtonInteraction,
): Promise<void> {
  if (!interaction.customId.startsWith(`${EVENT_FORMAT_WIZARD_PREFIX}:`)) {
    return;
  }

  const [, field] = interaction.customId.split(":");

  if (
    field === QUICK_FILL_CUSTOM_ASK_YES_ACTION ||
    field === QUICK_FILL_CUSTOM_ASK_NO_ACTION ||
    field === QUICK_FILL_CUSTOM_ADD_ACTION ||
    field === QUICK_FILL_CUSTOM_POST_ACTION ||
    field === QUICK_FILL_CUSTOM_CANCEL_ACTION
  ) {
    const draft = getPendingQuickFillPost(interaction.user.id);

    if (field === QUICK_FILL_CUSTOM_CANCEL_ACTION) {
      clearPendingQuickFillPost(interaction.user.id);
      deleteWizardState(interaction.user.id);
      await interaction.update({
        flags: MessageFlagsBitField.Flags.IsComponentsV2,
        components: [
          new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent("Quick fill cancelled."),
          ),
        ],
        allowedMentions: { parse: [] },
      });
      return;
    }

    if (!draft) {
      await interaction.reply({
        content: "That quick-fill draft expired. Run the command again.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    if (field === QUICK_FILL_CUSTOM_ASK_YES_ACTION) {
      await interaction.update({
        flags: MessageFlagsBitField.Flags.IsComponentsV2,
        components: [buildCustomResponseSetupContainer(draft.buttonConfig)],
        allowedMentions: { parse: [] },
      });
      return;
    }

    if (field === QUICK_FILL_CUSTOM_ADD_ACTION) {
      if (draft.buttonConfig.extraButtons.length >= MAX_EXTRA_ATTENDANCE_BUTTONS) {
        await interaction.reply({
          content: `You already reached the maximum of ${MAX_EXTRA_ATTENDANCE_BUTTONS} custom buttons.`,
          ephemeral: true,
        });
        autoDeleteReply(interaction);
        return;
      }

      await interaction.showModal(buildQuickFillCustomButtonModal(interaction.user.id));
      return;
    }

    if (field === QUICK_FILL_CUSTOM_ASK_NO_ACTION || field === QUICK_FILL_CUSTOM_POST_ACTION) {
      try {
        const result = await postPreparedQuickFillAnnouncement(interaction, draft);
        clearPendingQuickFillPost(interaction.user.id);
        deleteWizardState(interaction.user.id);

        const setupSuffix = result.setupThreadId
          ? ` Control panel thread: <#${result.setupThreadId}>.`
          : "";

        await interaction.update({
          flags: MessageFlagsBitField.Flags.IsComponentsV2,
          components: [
            new ContainerBuilder().addTextDisplayComponents(
              new TextDisplayBuilder().setContent(`Posted. ${result.messageUrl}${setupSuffix}`),
            ),
          ],
          allowedMentions: { parse: [] },
        });
      } catch (err) {
        logger.warn("[EventFormatWizard] Failed to post quick-fill draft", err);
        await interaction.reply({
          content: "Failed to post the announcement. Check my channel permissions and try again.",
          ephemeral: true,
        });
        autoDeleteReply(interaction);
      }
      return;
    }
  }

  const client = interaction.client as CustomClient;
  if (field === "time") {
    const state = getFreshState(interaction.user.id);
    let stored: { label: string; offsetMinutes: number } | null = null;
    try {
      stored = await resolveStoredTimezone(interaction.user.id);
    } catch {
      stored = null;
    }
    const modal = stored
      ? buildEventTimeModalNoTimezone(interaction.user.id, state.kind)
      : buildEventTimeModalWithTimezone(interaction.user.id, state.kind);
    await interaction.showModal(modal);
    return;
  }

  if (field === "type_input") {
    const state = getWizardState(interaction.user.id);
    if (!state) {
      await interaction.reply({
        content: "That session expired. Run the command again.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }
    if (state.kind !== "event" && state.kind !== "request") {
      await interaction.reply({
        content: "Event type is only used for event and request quick fill.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }
    await interaction.showModal(buildEventTypeModal(interaction.user.id, state.eventType));
    return;
  }

  if (field === "deployment") {
    const state = getWizardState(interaction.user.id);
    if (!state) {
      await interaction.reply({
        content: "That session expired. Run the command again.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }
    if (state.kind !== "event" && state.kind !== "operation") {
      await interaction.reply({
        content: "Deployment is only used for event and operation quick fill.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }
    await interaction.showModal(
      buildDeploymentModal(interaction.user.id, state.deploymentAor, state.deploymentAo),
    );
    return;
  }

  if (field === "details") {
    const state = getWizardState(interaction.user.id);
    if (!state) {
      await interaction.reply({
        content: "That session expired. Run the command again.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }
    const missing = getMissingFields(state, client.config);
    if (missing.length) {
      await interaction.reply({
        content: `Set ${missing.join(", ")} before opening details.`,
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }
    await interaction.showModal(buildEventFormatWizardModal(interaction.user.id, state.kind));
  }
}

/**
 * @description Handles event format wizard select for interaction handling.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleEventFormatWizardSelect(
  interaction:
    | StringSelectMenuInteraction
    | UserSelectMenuInteraction
    | MentionableSelectMenuInteraction,
): Promise<void> {
  if (!interaction.customId.startsWith(`${EVENT_FORMAT_WIZARD_PREFIX}:`)) {
    return;
  }

  const [, field] = interaction.customId.split(":");
  const state = getFreshState(interaction.user.id);
  const client = interaction.client as CustomClient;
  const kind = state.kind ?? "event";

  switch (field) {
    case "cohost":
      if (!interaction.isMentionableSelectMenu() && !interaction.isUserSelectMenu()) return;

      if (!interaction.guild) {
        await interaction.reply({
          content: "This can only be used inside the server.",
          ephemeral: true,
        });
        autoDeleteReply(interaction);
        return;
      }

      const selectedId = interaction.values[0];
      if (!selectedId) {
        state.coHostId = undefined;
        state.coHostType = undefined;
        await interaction.deferUpdate();
        return;
      }

      if (interaction.isMentionableSelectMenu() && interaction.roles.has(selectedId)) {
        if (kind === "event") {
          const allowedRoleIds = getLoreOpsRoleIds(client.config);
          if (allowedRoleIds.length && !allowedRoleIds.includes(selectedId)) {
            await interaction.reply({
              content: "Co-host role must be Lore/Operations.",
              ephemeral: true,
            });
            autoDeleteReply(interaction);
            return;
          }
        }

        state.coHostId = selectedId;
        state.coHostType = "role";
        await interaction.deferUpdate();
        return;
      }

      try {
        const member = await interaction.guild.members.fetch(selectedId);
        if (kind === "event") {
          const allowedRoleIds = getLoreOpsRoleIds(client.config);
          if (allowedRoleIds.length) {
            const hasRole = member.roles.cache.some((role) => allowedRoleIds.includes(role.id));
            if (!hasRole) {
              await interaction.reply({
                content: "Co-host must be in the Sub-Department of Lore/Operations.",
                ephemeral: true,
              });
              autoDeleteReply(interaction);
              return;
            }
          }
        }

        state.coHostId = member.id;
        state.coHostType = "user";
        await interaction.deferUpdate();
      } catch {
        await interaction.reply({
          content: "Could not find that member in the server.",
          ephemeral: true,
        });
        autoDeleteReply(interaction);
      }
      return;
    case "ping":
      if (interaction.isStringSelectMenu()) {
        const selected = interaction.values[0];
        if (selected === "no_ping_config") {
          await interaction.deferUpdate();
          return;
        }
        state.ping = selected;
        await interaction.deferUpdate();
      }
      return;
    case "genre":
      if (kind !== "event" && kind !== "request") {
        await interaction.deferUpdate();
        return;
      }
      if (interaction.isStringSelectMenu()) {
        state.genre = interaction.values[0];
        await interaction.deferUpdate();
      }
      return;
    case "strictness":
      if (kind !== "event" && kind !== "request") {
        await interaction.deferUpdate();
        return;
      }
      if (interaction.isStringSelectMenu()) {
        state.strictness = interaction.values[0];
        await interaction.deferUpdate();
      }
      return;
    default:
      await interaction.deferUpdate();
  }
}

/**
 * @description Handles event format wizard time modal for interaction handling.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleEventFormatWizardTimeModal(
  interaction: ModalSubmitInteraction,
): Promise<void> {
  if (!interaction.customId.startsWith(`${EVENT_FORMAT_WIZARD_TIME_MODAL_PREFIX}:`)) {
    return;
  }

  const [, ownerId] = interaction.customId.split(":");
  if (ownerId && ownerId !== interaction.user.id) {
    await interaction.reply({
      content: "This time form was opened by another user.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  const state = getWizardState(interaction.user.id);
  if (!state) {
    await interaction.reply({
      content: "That time form expired. Run the command again.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  let timezoneInputRaw = "";
  try {
    timezoneInputRaw = interaction.fields.getTextInputValue("timezone").trim();
  } catch {
    timezoneInputRaw = "";
  }
  let timeInputDmy = "";
  let timeInputMdy = "";
  try {
    timeInputDmy = interaction.fields.getTextInputValue("datetime_dmy").trim();
  } catch {
    timeInputDmy = "";
  }
  try {
    timeInputMdy = interaction.fields.getTextInputValue("datetime_mdy").trim();
  } catch {
    timeInputMdy = "";
  }
  const timeInput = timeInputDmy || timeInputMdy;

  let timezoneLabel = normalizeTimezoneLabel(timezoneInputRaw);
  let offsetMinutes: number | null = null;
  let timezoneSource = "input";

  if (timezoneLabel) {
    offsetMinutes = parseTimezoneOffset(timezoneLabel);
    if (offsetMinutes === null) {
      await interaction.reply({
        content:
          "Invalid timezone. Use EST/PST/CST/CET, GMT+1/GMT-6/UTC+1/UTC-6, or IANA zones like Europe/Berlin or America/New_York.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }
  } else {
    const stored = await resolveStoredTimezone(interaction.user.id);
    if (!stored) {
      await interaction.reply({
        content:
          "No saved timezone found. Enter a timezone or update it in your enlistment application.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }
    timezoneLabel = stored.label;
    offsetMinutes = stored.offsetMinutes;
    timezoneSource = "saved";
  }

  if (!timeInput) {
    await interaction.reply({
      content: "Enter a time in either the DD/MM/YYYY or MM/DD/YYYY field.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  const parsedTime = timeInputDmy
    ? parseDateTime(timeInputDmy, "DMY")
    : parseDateTime(timeInputMdy, "MDY");
  if (!parsedTime) {
    await interaction.reply({
      content: "Invalid time. Use DD/MM/YYYY HH:MM or MM/DD/YYYY HH:MM in the matching field.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  const unix = toUnixTimestamp(parsedTime, offsetMinutes);
  if (!unix) {
    await interaction.reply({
      content: "Could not convert that time. Double-check your inputs.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  state.eventTimeUnix = unix;

  if (timezoneSource === "input" && timezoneLabel) {
    try {
      await RosterEntryModel.updateOne(
        { discordId: interaction.user.id },
        {
          $set: {
            timezone: timezoneLabel,
            timezoneOffsetMinutes: offsetMinutes,
            timezoneUpdatedAt: new Date(),
          },
        },
      ).exec();
      await UserTimezoneModel.updateOne(
        { discordId: interaction.user.id },
        {
          $set: {
            timezone: timezoneLabel,
            timezoneOffsetMinutes: offsetMinutes,
          },
        },
        { upsert: true },
      ).exec();
    } catch (err) {
      logger.warn("[EventFormatWizard] Failed to store timezone from time modal", err);
    }
  }

  const timeLabel =
    state.kind === "training"
      ? "Training time"
      : state.kind === "operation"
        ? "Operation time"
      : state.kind === "request"
          ? "Request time"
          : "Event time";

  await interaction.reply({
    content: `${timeLabel} set to ${formatEventTime(unix)} (timezone ${timezoneLabel}${timezoneSource === "saved" ? ", saved" : ""}).`,
    ephemeral: true,
    allowedMentions: { parse: [] },
  });
  autoDeleteReply(interaction);
}

/**
 * @description Retrieves missing fields for interaction handling.
 * @param state - Input state required to retrieve the required data.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getMissingFields(state: WizardState, config: IConfig): string[] {
  const missing: string[] = [];
  const pingConfigured = buildPingOptions(config, state.kind).length > 0;
  if (state.kind !== "request" && pingConfigured && !state.ping) missing.push("ping");
  if (!state.eventTimeUnix) missing.push("time");
  if (state.kind === "event" || state.kind === "request") {
    if (!state.eventType) missing.push("event type");
    if (!state.genre) missing.push("genre");
    if (!state.strictness) missing.push("strictness");
  }
  if ((state.kind === "event" || state.kind === "operation") && (!state.deploymentAor || !state.deploymentAo)) {
    missing.push("deployment (AOR/AO)");
  }
  return missing;
}

/**
 * @description Handles event format wizard field modal for interaction handling.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleEventFormatWizardFieldModal(
  interaction: ModalSubmitInteraction,
): Promise<void> {
  if (!interaction.customId.startsWith(`${EVENT_FORMAT_WIZARD_FIELD_MODAL_PREFIX}:`)) {
    return;
  }

  const [, ownerId, field] = interaction.customId.split(":");
  if (ownerId && ownerId !== interaction.user.id) {
    await interaction.reply({
      content: "This form was opened by another user.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  const state = getWizardState(interaction.user.id);
  if (!state) {
    await interaction.reply({
      content: "That session expired. Run the command again.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  if (field === "event_type") {
    if (state.kind !== "event" && state.kind !== "request") {
      await interaction.reply({
        content: "Event type is only used for event and request quick fill.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    const eventType = interaction.fields.getTextInputValue("event_type").trim();
    if (!eventType) {
      await interaction.reply({
        content: "Event type cannot be blank.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    state.eventType = eventType;
    await interaction.reply({
      content: `Event type set to **${eventType}**.`,
      ephemeral: true,
      allowedMentions: { parse: [] },
    });
    autoDeleteReply(interaction);
    return;
  }

  if (field === "deployment") {
    if (state.kind !== "event" && state.kind !== "operation") {
      await interaction.reply({
        content: "Deployment is only used for event and operation quick fill.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    const aor = interaction.fields.getTextInputValue("deployment_aor").trim();
    const ao = interaction.fields.getTextInputValue("deployment_ao").trim();
    if (!aor || !ao) {
      await interaction.reply({
        content: "Both AOR and AO are required.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    state.deploymentAor = aor;
    state.deploymentAo = ao;
    await interaction.reply({
      content: `Deployment set to **${formatDeployment(aor, ao)}**.`,
      ephemeral: true,
      allowedMentions: { parse: [] },
    });
    autoDeleteReply(interaction);
    return;
  }

  await interaction.reply({
    content: "Unsupported field form.",
    ephemeral: true,
  });
  autoDeleteReply(interaction);
}

export {
  handleEventAttendanceButton,
  handleEventAttendanceModal,
} from "./eventFormatWizard/attendanceInteractions";

/**
 * @description Handles event format wizard modal for interaction handling.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleEventFormatWizardModal(
  interaction: ModalSubmitInteraction,
): Promise<void> {
  if (!interaction.customId.startsWith(`${EVENT_FORMAT_WIZARD_MODAL_PREFIX}:`)) {
    return;
  }

  const [, ownerId, mode] = interaction.customId.split(":");
  if (ownerId && ownerId !== interaction.user.id) {
    await interaction.reply({
      content: "This test form was opened by another user.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  if (mode === QUICK_FILL_CUSTOM_BUTTON_MODAL_MODE) {
    const draft = getPendingQuickFillPost(interaction.user.id);
    if (!draft) {
      await interaction.reply({
        content: "That quick-fill draft expired. Run the command again.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    const currentConfig = getAttendanceButtonConfig(draft.buttonConfig);
    if (currentConfig.extraButtons.length >= MAX_EXTRA_ATTENDANCE_BUTTONS) {
      await interaction.reply({
        content: `You already have the maximum of ${MAX_EXTRA_ATTENDANCE_BUTTONS} custom buttons.`,
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    const labelInput = interaction.fields.getTextInputValue("extra_button_label").trim();
    const emojiInput = interaction.fields.getTextInputValue("extra_button_emoji");
    const limitInput = interaction.fields.getTextInputValue("extra_button_limit").trim();
    const requiredRolesInput = interaction.fields.getTextInputValue("extra_button_required_roles");
    if (!labelInput) {
      await interaction.reply({
        content: "Button label cannot be empty.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    const normalizedEmoji = sanitizeButtonEmoji(emojiInput);
    if (normalizedEmoji && !parseButtonEmoji(normalizedEmoji)) {
      await interaction.reply({
        content: "Button emoji looks invalid. Use a unicode emoji or custom emoji format `<:name:id>`.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    let parsedLimit: number | undefined;
    if (limitInput.length > 0) {
      const limitValue = Number(limitInput);
      if (!Number.isFinite(limitValue) || !Number.isInteger(limitValue) || limitValue < 1) {
        await interaction.reply({
          content: "Max clicks must be a whole number greater than 0.",
          ephemeral: true,
        });
        autoDeleteReply(interaction);
        return;
      }

      parsedLimit = Math.min(999, limitValue);
    }

    const requiredRoleIds = parseRequiredRoleIdsInput(requiredRolesInput);
    if (requiredRolesInput.trim().length > 0 && requiredRoleIds.length === 0) {
      await interaction.reply({
        content: "Required roles must include role mention(s) like `<@&roleId>` or raw role IDs.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    const newButton = createExtraAttendanceButton(
      currentConfig.extraButtons,
      labelInput,
      normalizedEmoji,
      {
        maxSelections: parsedLimit,
        requiredRoleIds,
      },
    );

    const nextConfig = getAttendanceButtonConfig({
      ...currentConfig,
      extraButtons: [...currentConfig.extraButtons, newButton],
    });

    setPendingQuickFillPost(interaction.user.id, {
      channelId: draft.channelId,
      guildId: draft.guildId,
      kind: draft.kind,
      creatorUserId: draft.creatorUserId,
      announcementContent: draft.announcementContent,
      pingRoleId: draft.pingRoleId,
      eventTimeUnix: draft.eventTimeUnix,
      buttonConfig: nextConfig,
    });

    await interaction.reply({
      flags: MessageFlagsBitField.Flags.IsComponentsV2,
      components: [buildCustomResponseSetupContainer(nextConfig)],
      ephemeral: true,
      allowedMentions: { parse: [] },
    });
    return;
  }

  const state = getWizardState(interaction.user.id);
  if (!state) {
    await interaction.reply({
      content: "That test session expired. Run the command again.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  const getInput = (key: string): string => {
    try {
      return interaction.fields.getTextInputValue(key);
    } catch {
      return "";
    }
  };

  const client = interaction.client as CustomClient;
  const missing = getMissingFields(state, client.config);
  if (missing.length) {
    await interaction.reply({
      content: `Set ${missing.join(", ")} before posting.`,
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  const host = `<@${interaction.user.id}>`;
  const coHost = state.coHostId
    ? state.coHostType === "role"
      ? `<@&${state.coHostId}>`
      : `<@${state.coHostId}>`
    : "TBA";
  const ping = formatPing(state.ping);
  const eventTime = formatEventTime(state.eventTimeUnix);
  const title = (getInput("title") || "[Insert Title]").trim() || "[Insert Title]";
  const calendarConfig = client.config.events?.googleCalendar;
  const calendarEnabled = calendarConfig?.enabled !== false;
  const calendarDurationMinutes =
    typeof calendarConfig?.defaultDurationMinutes === "number"
      ? Math.max(15, Math.min(24 * 60, Math.floor(calendarConfig.defaultDurationMinutes)))
      : 90;

  let output = "";
  let calendarDetails = "";
  let calendarLocation = "";

  if (state.kind === "training") {
    const details = getInput("details") || "TBA";
    const psc = getInput("psc").trim() || "TBA";
    calendarDetails = `Training Details: ${details}`;
    calendarLocation = TRAINING_MAP_LABEL;

    output = [
      `# ${title}`,
      SEP_BIG_VISIBLE,
      "## Participants",
      `**\`Host:\`** ${host}`,
      `**\`Co-Host:\`** ${coHost}`,
      `**\`Ping:\`** ${ping}`,
      "",
      SEP_BIG_VISIBLE,
      "## Information",
      `**\`Map:\`** ${TRAINING_MAP_LABEL}`,
      `**\`Deployment Time:\`** ${eventTime} (15 mins)`,
      `**\`Private Server Code:\`** ${psc}`,
      `**\`Event Details:\`** ${details}`,
    ].join("\n");
  } else if (state.kind === "operation") {
    const documentUrl = getInput("document").trim();
    const psc = getInput("psc").trim() || "TBA";
    const details = getInput("details") || "TBA";
    const notesRaw = getInput("notes");
    const deployment = formatDeployment(state.deploymentAor, state.deploymentAo);
    const notes = formatLines(notesRaw, ">");
    const docLabel = title || "Operation Document";
    const document = documentUrl
      ? `**[${docLabel}](${documentUrl})**`
      : "TBA";
    calendarDetails = `Operation Details: ${details}${documentUrl ? `\nDocument: ${documentUrl}` : ""}`;
    calendarLocation = deployment;

    output = [
      `# ${title}`,
      SEP_BIG_VISIBLE,
      "## Participants",
      `**\`Host/Commander:\`** ${host}`,
      `**\`Co-Host/Leader:\`** ${coHost}`,
      `**\`Ping:\`** ${ping}`,
      "",
      `**\`Document:\`** ${document}`,
      "",
      SEP_BIG_VISIBLE,
      "## Information",
      `**\`Deployment:\`**\n> ${deployment}`,
      `**\`Deployment Time:\`** ${eventTime}`,
      `**\`Private Server Code:\`** ${psc}`,
      `**\`Operation Details:\`** ${details}`,
      "",
      SEP_SMALL_VISIBLE,
      "### Notes:",
      notes,
    ].join("\n");
  } else if (state.kind === "request") {
    const requestTitle = (getInput("request_title") || "").trim();
    const notes = getInput("notes")?.trim() || "None provided";
    const genreLabels = toLabelMap(getGenreOptions(client.config));
    const strictnessLabels = toLabelMap(getStrictnessOptions(client.config));

    const eventType = state.eventType?.trim() || "TBA";
    const genre = genreLabels[state.genre ?? ""] ?? "TBA";
    const strictness = strictnessLabels[state.strictness ?? ""] ?? "TBA";

    output = [
      "# Event Request",
      `**\`Requester:\`** ${host}`,
      `**\`Event Type:\`** ${eventType}`,
      `**\`Genre:\`** ${genre}`,
      `**\`Strictness:\`** ${strictness}`,
      `**\`Preferred Time:\`** ${eventTime}`,
      `**\`Event Name:\`** ${requestTitle || "TBA"}`,
      `**\`Notes:\`** ${notes}`,
    ].join("\n");
  } else {
    const details = getInput("details") || "TBA";
    const objectivesRaw = getInput("objectives");
    const notesRaw = getInput("notes");

    const genreLabels = toLabelMap(getGenreOptions(client.config));
    const strictnessLabels = toLabelMap(getStrictnessOptions(client.config));

    const eventType = state.eventType?.trim() || "TBA";
    const genre = genreLabels[state.genre ?? ""] ?? "TBA";
    const strictness = strictnessLabels[state.strictness ?? ""] ?? "TBA";
    const deployment = formatDeployment(state.deploymentAor, state.deploymentAo);
    calendarDetails = `Type: ${eventType}\nGenre: ${genre}\nStrictness: ${strictness}\nEvent Details: ${details}`;
    calendarLocation = deployment;

    const objectives = formatLines(objectivesRaw, "*");
    const notes = formatLines(notesRaw, ">");

    output = [
      `# ${title}`,
      SEP_BIG_VISIBLE,
      "## Participants",
      `**\`Host:\`** ${host}`,
      `**\`Co-Host:\`** ${coHost}`,
      `**\`Ping:\`** ${ping}`,
      "",
      SEP_BIG_VISIBLE,
      "## Information",
      `**\`Type:\`** ${eventType}`,
      `**\`Genre:\`** ${genre}`,
      `**\`Strictness:\`** ${strictness}`,
      `**\`Deployment:\`** ${deployment}`,
      `**\`Time:\`** ${eventTime}`,
      "**`PSC:`** TBA",
      `**\`Event Details:\`** ${details}`,
      "",
      SEP_SMALL_VISIBLE,
      "### Objectives:",
      objectives,
      "",
      SEP_SMALL_VISIBLE,
      "### Notes:",
      notes,
    ].join("\n");
  }

  if (calendarEnabled && state.kind !== "request" && state.eventTimeUnix) {
    const calendarUrl = buildGoogleCalendarTemplateUrl({
      title,
      startUnix: state.eventTimeUnix,
      durationMinutes: calendarDurationMinutes,
      details: calendarDetails,
      location: calendarLocation,
    });

    output = [
      output,
      "",
      SEP_SMALL_INVISIBLE,
      `**\`Calendar:\`** [Add to Google Calendar](${calendarUrl})`,
    ].join("\n");
  }

  const pingRoleId = getPingRoleId(state.ping);
  const announcementContent = output;

  const channel = interaction.channel;
  if (!channel || !channel.isTextBased() || !("send" in channel)) {
    await interaction.reply({
      content: "Could not post in this channel. Try again in a text channel.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  if (state.kind !== "request") {
    const defaultButtonConfig = getDefaultAttendanceButtonConfig();
    setPendingQuickFillPost(interaction.user.id, {
      channelId: channel.id,
      guildId: interaction.guildId ?? undefined,
      kind: state.kind,
      creatorUserId: interaction.user.id,
      announcementContent,
      pingRoleId,
      eventTimeUnix: state.eventTimeUnix,
      buttonConfig: defaultButtonConfig,
    });
    deleteWizardState(interaction.user.id);

    await interaction.reply({
      flags: MessageFlagsBitField.Flags.IsComponentsV2,
      components: [buildCustomResponsePromptContainer()],
      ephemeral: true,
      allowedMentions: { parse: [] },
    });
    return;
  }

  try {
    const payload: {
      flags: number;
      components: [ContainerBuilder];
      allowedMentions: { parse: [] };
    } = {
      flags: MessageFlagsBitField.Flags.IsComponentsV2,
      components: [
        new ContainerBuilder().addTextDisplayComponents(
          new TextDisplayBuilder().setContent(announcementContent),
        ),
      ],
      allowedMentions: { parse: [] },
    };

    const posted = await channel.send(payload);
    deleteWizardState(interaction.user.id);
    clearPendingQuickFillPost(interaction.user.id);

    await interaction.reply({
      content: `Posted. ${posted.url}`,
      ephemeral: true,
      allowedMentions: { parse: [] },
    });
    autoDeleteReply(interaction);
  } catch (err) {
    logger.error("[EventFormatWizard] Failed to post event announcement", err);
    await interaction.reply({
      content: "Failed to post the announcement. Check my channel permissions and try again.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
  }
}

/**
 * @description Builds event format wizard modal for interaction handling.
 * @param userId - Input user id required to build the required output.
 * @param kind - Input kind required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildEventFormatWizardModal(userId: string, kind: WizardKind) {
  const modal = new ModalBuilder()
    .setCustomId(`${EVENT_FORMAT_WIZARD_MODAL_PREFIX}:${userId}`)
    .setTitle(
      kind === "training"
        ? "Training Format Details"
        : kind === "operation"
          ? "Operation Format Details"
          : kind === "request"
            ? "Event Request Details"
            : "Event Format Details",
    );

  if (kind === "training") {
    const title = new TextInputBuilder()
      .setCustomId("title")
      .setLabel("Title")
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setPlaceholder("Training: Live Fire");

    const details = new TextInputBuilder()
      .setCustomId("details")
      .setLabel("Training Details")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setPlaceholder("Short overview of the training or tryout.");

    const psc = new TextInputBuilder()
      .setCustomId("psc")
      .setLabel("Private Server Code")
      .setStyle(TextInputStyle.Short)
      .setRequired(false)
      .setPlaceholder("Leave blank for TBA");

    modal.addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(title),
      new ActionRowBuilder<TextInputBuilder>().addComponents(details),
      new ActionRowBuilder<TextInputBuilder>().addComponents(psc),
    );

    return modal;
  }

  if (kind === "operation") {
    const title = new TextInputBuilder()
      .setCustomId("title")
      .setLabel("Title")
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setPlaceholder("Operation: Anchor Break");

    const document = new TextInputBuilder()
      .setCustomId("document")
      .setLabel("Operation Document Link")
      .setStyle(TextInputStyle.Short)
      .setRequired(false)
      .setPlaceholder("https://docs.google.com/...");

    const psc = new TextInputBuilder()
      .setCustomId("psc")
      .setLabel("Private Server Code")
      .setStyle(TextInputStyle.Short)
      .setRequired(false)
      .setPlaceholder("Leave blank for TBA");

    const details = new TextInputBuilder()
      .setCustomId("details")
      .setLabel("Operation Details")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setPlaceholder("Short overview of the operation.");

    const notes = new TextInputBuilder()
      .setCustomId("notes")
      .setLabel("Notes (one per line)")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(false)
      .setPlaceholder("Note 1\nNote 2");

    modal.addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(title),
      new ActionRowBuilder<TextInputBuilder>().addComponents(document),
      new ActionRowBuilder<TextInputBuilder>().addComponents(psc),
      new ActionRowBuilder<TextInputBuilder>().addComponents(details),
      new ActionRowBuilder<TextInputBuilder>().addComponents(notes),
    );

    return modal;
  }

  if (kind === "request") {
    const requestTitle = new TextInputBuilder()
      .setCustomId("request_title")
      .setLabel("Event Name (optional)")
      .setStyle(TextInputStyle.Short)
      .setRequired(false)
      .setPlaceholder("Example: Night Patrol");

    const notes = new TextInputBuilder()
      .setCustomId("notes")
      .setLabel("Notes / Reason")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(true)
      .setPlaceholder("Why this event, any preferred details, etc.");

    modal.addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(requestTitle),
      new ActionRowBuilder<TextInputBuilder>().addComponents(notes),
    );

    return modal;
  }

  const title = new TextInputBuilder()
    .setCustomId("title")
    .setLabel("Title")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setPlaceholder("Operation: Anchor Break");

  const details = new TextInputBuilder()
    .setCustomId("details")
    .setLabel("Event Details")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setPlaceholder("Short overview of the event.");

  const objectives = new TextInputBuilder()
    .setCustomId("objectives")
    .setLabel("Objectives (one per line)")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setPlaceholder("Objective 1\nObjective 2\nObjective 3");

  const notes = new TextInputBuilder()
    .setCustomId("notes")
    .setLabel("Notes (one per line)")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(false)
    .setPlaceholder("Note 1\nNote 2");

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(title),
    new ActionRowBuilder<TextInputBuilder>().addComponents(details),
    new ActionRowBuilder<TextInputBuilder>().addComponents(objectives),
    new ActionRowBuilder<TextInputBuilder>().addComponents(notes),
  );

  return modal;
}

/**
 * @description Formats lines for interaction handling.
 * @param input - Input input required to format outgoing content.
 * @param prefix - Input prefix required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatLines(input: string, prefix: string): string {
  const normalizedPrefix = prefix.trim();
  const lines = input
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (!lines.length) {
    return `${normalizedPrefix} TBD`;
  }

  return lines
    .map((line) => {
      const alreadyPrefixed =
        line.startsWith(normalizedPrefix) || (normalizedPrefix === "*" && line.startsWith("-"));
      return alreadyPrefixed ? line : `${normalizedPrefix} ${line}`;
    })
    .join("\n");
}
