/**
 * @file src/interactions/eventFormatWizard/attendanceInteractions.ts
 * @description Attendance button and modal interaction handlers for event format wizard.
 */
import {
  ButtonInteraction,
  MessageFlagsBitField,
  ModalSubmitInteraction,
} from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";
import { autoDeleteReply } from "./wizardCore";
import {
  AttendanceButtonConfig,
  AttendanceChoice,
  AttendanceKind,
  EVENT_ATTENDANCE_MODAL_PREFIX,
  EVENT_ATTENDANCE_PREFIX,
  MAX_EXTRA_ATTENDANCE_BUTTONS,
  buildAnnouncementAllowedMentions,
  buildAttendanceAddButtonModal,
  buildAttendanceAnnouncementModal,
  buildAttendanceEmojisModal,
  buildAttendanceLabelsModal,
  buildAttendanceMessageContainer,
  buildAttendanceSetupContainer,
  createExtraAttendanceButton,
  canManageAttendanceSetup,
  deleteAttendanceRecord,
  ensureAttendanceSetupRecord,
  getAttendanceButtonConfig,
  getAttendanceState,
  getStoredAttendanceAnnouncementContent,
  parseButtonEmoji,
  parseEventTimeUnixFromAnnouncementContent,
  parseRequiredRoleIdsInput,
  persistAttendanceState,
  pruneAttendanceStateByConfig,
  resolveAttendanceAnnouncementContent,
  sanitizeButtonEmoji,
  updateAttendanceMessage,
} from "./attendanceHelpers";

/**
 * @description Checks whether a component tree contains a specific custom id.
 * @param node - Input node required to inspect incoming data.
 * @param customId - Input custom id required to inspect incoming data.
 * @returns True when the check passes; otherwise false.
 */
function nodeContainsCustomId(node: unknown, customId: string): boolean {
  if (!node || typeof node !== "object") return false;

  const candidate = node as {
    customId?: string;
    custom_id?: string;
    components?: unknown[];
  };

  if (candidate.customId === customId || candidate.custom_id === customId) {
    return true;
  }

  if (!Array.isArray(candidate.components)) {
    return false;
  }

  return candidate.components.some((child) => nodeContainsCustomId(child, customId));
}

/**
 * @description Checks whether a message contains a specific custom id.
 * @param message - Input message required to inspect incoming data.
 * @param customId - Input custom id required to inspect incoming data.
 * @returns True when the check passes; otherwise false.
 */
function messageContainsCustomId(
  message: { components?: unknown[] } | null | undefined,
  customId: string,
): boolean {
  if (!message || !Array.isArray(message.components)) return false;
  return message.components.some((component) => nodeContainsCustomId(component, customId));
}

/**
 * @description Refreshes the control panel message after modal changes for interaction handling.
 * @param interaction - Input interaction required to refresh existing data.
 * @param eventMessageId - Input event message id required to refresh existing data.
 * @param creatorUserId - Input creator user id required to refresh existing data.
 * @param config - Input config required to refresh existing data.
 * @param setupThreadId - Input setup thread id required to refresh existing data.
 * @returns Completes after applying side effects for this routine.
 */
async function refreshControlPanelFromModal(
  interaction: ModalSubmitInteraction,
  eventMessageId: string,
  creatorUserId: string,
  config: AttendanceButtonConfig,
  setupThreadId?: string,
): Promise<void> {
  const expectedCustomId = `${EVENT_ATTENDANCE_PREFIX}:edit_message:${eventMessageId}`;
  const client = interaction.client as CustomClient;
  const tryEdit = async (message: { edit: (payload: any) => Promise<unknown> }) => {
    await message.edit({
      flags: MessageFlagsBitField.Flags.IsComponentsV2,
      components: [buildAttendanceSetupContainer(eventMessageId, creatorUserId, config)],
      allowedMentions: { parse: [] },
    });
    return true;
  };

  try {
    if (interaction.message && messageContainsCustomId(interaction.message, expectedCustomId)) {
      await tryEdit(interaction.message);
      return;
    }
  } catch (err) {
    logger.warn("[EventFormatWizard] Failed to refresh control panel message", err);
  }

  const channelIds = Array.from(
    new Set(
      [setupThreadId, interaction.channelId]
        .map((value) => value?.trim())
        .filter((value): value is string => Boolean(value)),
    ),
  );

  for (const channelId of channelIds) {
    const channel = await client.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased() || !("messages" in channel)) continue;

    const recentMessages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
    if (!recentMessages) continue;

    const controlPanelMessage = recentMessages.find(
      (message) =>
        message.author?.id === client.user?.id &&
        messageContainsCustomId(message as unknown as { components?: unknown[] }, expectedCustomId),
    );

    if (!controlPanelMessage) continue;

    try {
      await tryEdit(controlPanelMessage);
      return;
    } catch (err) {
      logger.warn("[EventFormatWizard] Failed to refresh control panel message", err);
    }
  }

  logger.warn("[EventFormatWizard] Could not find control panel message to refresh", {
    eventMessageId,
    setupThreadId: setupThreadId ?? undefined,
    interactionChannelId: interaction.channelId,
  });
}

/**
 * @description Attempts to close the active control panel thread for interaction handling.
 * @param interaction - Input interaction required to close active context.
 * @returns Completes after applying side effects for this routine.
 */
async function closeControlPanelThread(interaction: ButtonInteraction): Promise<void> {
  const channel = interaction.channel;
  if (!channel || !("isThread" in channel) || !channel.isThread()) return;
  await channel.setArchived(true, "Event deleted from control panel").catch(() => null);
  await channel.setLocked(true, "Event deleted from control panel").catch(() => null);
}

/**
 * @description Deletes fallback reminder notice messages for an event.
 * @param client - Input client required to delete existing data.
 * @param channelId - Input channel id required to delete existing data.
 * @param reminderMessageIds - Input reminder message ids required to delete existing data.
 * @returns Returns the computed result for this routine.
 */
async function deleteReminderFallbackMessages(
  client: CustomClient,
  channelId: string | undefined,
  reminderMessageIds: string[] | undefined,
): Promise<number> {
  const uniqueIds = Array.from(
    new Set(
      (reminderMessageIds ?? [])
        .map((messageId) => String(messageId ?? "").trim())
        .filter((messageId) => /^\d{17,}$/.test(messageId)),
    ),
  );

  if (!channelId || !uniqueIds.length) {
    return 0;
  }

  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased() || !("messages" in channel)) {
    return 0;
  }

  let deletedCount = 0;
  for (const messageId of uniqueIds) {
    const message = await channel.messages.fetch(messageId).catch(() => null);
    if (!message) continue;

    const deleted = await message.delete().then(() => true).catch(() => false);
    if (deleted) {
      deletedCount += 1;
    }
  }

  return deletedCount;
}

/**
 * @description Handles event attendance button for interaction handling.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleEventAttendanceButton(
  interaction: ButtonInteraction,
): Promise<void> {
  if (!interaction.customId.startsWith(`${EVENT_ATTENDANCE_PREFIX}:`)) {
    return;
  }

  const [, actionRaw, targetMessageId, actionArg] = interaction.customId.split(":");

  const isSetupAction =
    actionRaw === "customize" ||
    actionRaw === "customize_labels" ||
    actionRaw === "customize_emojis" ||
    actionRaw === "edit_message" ||
    actionRaw === "delete_event" ||
    actionRaw === "add_more_buttons" ||
    actionRaw === "add_all_buttons" ||
    actionRaw === "add_attend" ||
    actionRaw === "add_maybe" ||
    actionRaw === "add_unavailable" ||
    actionRaw === "remove_attend" ||
    actionRaw === "remove_maybe" ||
    actionRaw === "remove_unavailable" ||
    actionRaw === "toggle_extra" ||
    actionRaw === "toggle_attend" ||
    actionRaw === "toggle_maybe" ||
    actionRaw === "toggle_unavailable";

  if (isSetupAction) {
    if (!targetMessageId) {
      await interaction.reply({
        content: "Missing target message for customization.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    const record = await ensureAttendanceSetupRecord(targetMessageId, interaction);
    if (!record) {
      await interaction.reply({
        content: "Could not load event control panel data right now. Try again in a few seconds.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    if (!canManageAttendanceSetup(record, interaction.user.id)) {
      await interaction.reply({
        content: "Only the event creator can customize these buttons.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    const currentConfig = getAttendanceButtonConfig(record ?? undefined);

    if (actionRaw === "customize" || actionRaw === "customize_labels") {
      await interaction.showModal(buildAttendanceLabelsModal(targetMessageId, currentConfig));
      return;
    }

    if (actionRaw === "customize_emojis") {
      await interaction.showModal(buildAttendanceEmojisModal(targetMessageId, currentConfig));
      return;
    }

    if (actionRaw === "edit_message") {
      const announcementContent = getStoredAttendanceAnnouncementContent(record);
      await interaction.showModal(
        buildAttendanceAnnouncementModal(targetMessageId, announcementContent),
      );
      return;
    }

    if (actionRaw === "add_more_buttons") {
      await interaction.showModal(buildAttendanceAddButtonModal(targetMessageId));
      return;
    }

    if (actionRaw === "delete_event") {
      const client = interaction.client as CustomClient;
      let deletedEventMessage = false;
      let deletedReminderMessageCount = 0;

      try {
        if (record.channelId) {
          const sourceChannel = await client.channels.fetch(record.channelId).catch(() => null);
          if (sourceChannel && sourceChannel.isTextBased() && "messages" in sourceChannel) {
            const sourceMessage = await sourceChannel.messages.fetch(targetMessageId).catch(() => null);
            if (sourceMessage) {
              await sourceMessage.delete().catch(() => null);
              deletedEventMessage = true;
            }
          }
        }
      } catch (err) {
        logger.warn("[EventFormatWizard] Failed to delete event message from control panel", err);
      }

      try {
        deletedReminderMessageCount = await deleteReminderFallbackMessages(
          client,
          record.channelId ?? undefined,
          record.reminder15FallbackMessageIds,
        );
      } catch (err) {
        logger.warn("[EventFormatWizard] Failed to delete fallback reminder messages", err);
      }

      try {
        await deleteAttendanceRecord(targetMessageId);
      } catch (err) {
        logger.warn("[EventFormatWizard] Failed to delete attendance record from control panel", err);
      }

      const reminderSuffix = deletedReminderMessageCount > 0
        ? ` Removed ${deletedReminderMessageCount} 15-minute reminder notice message(s).`
        : "";

      await interaction.reply({
        content: deletedEventMessage
          ? `Event deleted.${reminderSuffix} Closing control panel thread.`
          : `Event record removed. Original event message was already missing.${reminderSuffix} Closing control panel thread.`,
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      await closeControlPanelThread(interaction);
      return;
    }

    if (actionRaw === "toggle_extra" && !actionArg) {
      await interaction.reply({
        content: "Missing extra button id.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    if (
      actionRaw === "toggle_extra" &&
      !currentConfig.extraButtons.some((button) => button.id === actionArg)
    ) {
      await interaction.reply({
        content: "Could not find that extra button.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    const shouldAddAllButtons = actionRaw === "add_all_buttons";
    const nextExtraButtons =
      actionRaw === "toggle_extra" && actionArg
        ? currentConfig.extraButtons.map((button) =>
            button.id === actionArg
              ? { ...button, enabled: !button.enabled }
              : button,
          )
        : currentConfig.extraButtons;
    const nextConfig: AttendanceButtonConfig = {
      ...currentConfig,
      attendEnabled:
        shouldAddAllButtons
          ? true
          : actionRaw === "toggle_attend"
            ? !currentConfig.attendEnabled
            : actionRaw === "add_attend"
              ? true
              : actionRaw === "remove_attend"
                ? false
                : currentConfig.attendEnabled,
      maybeEnabled:
        shouldAddAllButtons
          ? true
          : actionRaw === "toggle_maybe"
            ? !currentConfig.maybeEnabled
            : actionRaw === "add_maybe"
              ? true
              : actionRaw === "remove_maybe"
                ? false
                : currentConfig.maybeEnabled,
      unavailableEnabled:
        shouldAddAllButtons
          ? true
          : actionRaw === "toggle_unavailable"
            ? !currentConfig.unavailableEnabled
            : actionRaw === "add_unavailable"
              ? true
              : actionRaw === "remove_unavailable"
                ? false
                : currentConfig.unavailableEnabled,
      extraButtons: nextExtraButtons,
    };

    const state = await getAttendanceState(targetMessageId);
    pruneAttendanceStateByConfig(state, nextConfig);

    const announcementContent = getStoredAttendanceAnnouncementContent(record);

    try {
      await persistAttendanceState(targetMessageId, state, {
        guildId: record.guildId ?? undefined,
        channelId: record.channelId ?? undefined,
        kind: (record.kind as AttendanceKind | undefined) ?? "unknown",
        creatorUserId: record.creatorUserId ?? undefined,
        announcementContent,
        setupThreadId: record.setupThreadId ?? undefined,
        buttonConfig: nextConfig,
      });

      const client = interaction.client as CustomClient;
      await updateAttendanceMessage(client, targetMessageId, state, announcementContent, nextConfig);
    } catch (err) {
      logger.warn("[EventFormatWizard] Failed to update attendance setup", err);
      await interaction.reply({
        content: "Could not update button setup. Check bot permissions and try again.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    await interaction.update({
      flags: MessageFlagsBitField.Flags.IsComponentsV2,
      components: [
        buildAttendanceSetupContainer(
          targetMessageId,
          record.creatorUserId || interaction.user.id,
          nextConfig,
        ),
      ],
      allowedMentions: { parse: [] },
    });
    return;
  }

  const choice: AttendanceChoice | null =
    actionRaw === "attend"
      ? "attend"
      : actionRaw === "maybe"
        ? "maybe"
        : actionRaw === "unavailable"
          ? "unavailable"
          : null;

  const extraButtonId = actionRaw === "extra" ? targetMessageId : null;

  if (!choice && !extraButtonId) {
    await interaction.reply({
      content: "Unknown attendance action.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  const messageId = interaction.message.id;
  const record = await ensureAttendanceSetupRecord(messageId, interaction);

  const buttonConfig = getAttendanceButtonConfig(record ?? undefined);

  if (extraButtonId) {
    const extraButton = buttonConfig.extraButtons.find(
      (button) => button.id === extraButtonId && button.enabled,
    );
    if (!extraButton) {
      await interaction.reply({
        content: "That button is no longer available.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    const announcementContent = resolveAttendanceAnnouncementContent(
      record?.announcementContent,
      interaction.message,
    );

    const state = await getAttendanceState(messageId);
    const userId = interaction.user.id;
    const selectedUsers = state.extraSelections.get(extraButton.id) ?? new Set<string>();
    const requiredRoleIds = extraButton.requiredRoleIds ?? [];

    if (!selectedUsers.has(userId) && requiredRoleIds.length > 0) {
      const guild = interaction.guild;
      if (!guild) {
        await interaction.reply({
          content: "Could not verify required roles for this button.",
          ephemeral: true,
        });
        autoDeleteReply(interaction);
        return;
      }

      const member = await guild.members.fetch(userId).catch(() => null);
      if (!member || !requiredRoleIds.some((roleId) => member.roles.cache.has(roleId))) {
        await interaction.reply({
          content: "You do not have the required role(s) for that button.",
          ephemeral: true,
        });
        autoDeleteReply(interaction);
        return;
      }
    }

    if (
      !selectedUsers.has(userId) &&
      typeof extraButton.maxSelections === "number" &&
      selectedUsers.size >= extraButton.maxSelections
    ) {
      await interaction.reply({
        content: `That button is full (${selectedUsers.size}/${extraButton.maxSelections}).`,
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    if (selectedUsers.has(userId)) {
      selectedUsers.delete(userId);
    } else {
      selectedUsers.add(userId);
    }

    state.extraSelections.set(extraButton.id, selectedUsers);

    try {
      await persistAttendanceState(messageId, state, {
        guildId: interaction.guildId ?? undefined,
        channelId: interaction.channelId ?? undefined,
        kind: (record?.kind as AttendanceKind | undefined) ?? "unknown",
        creatorUserId: record?.creatorUserId ?? undefined,
        announcementContent,
        setupThreadId: record?.setupThreadId ?? undefined,
        buttonConfig,
      });
    } catch (err) {
      logger.warn("[EventFormatWizard] Failed to persist extra attendance update", err);
    }

    await interaction.update({
      flags: MessageFlagsBitField.Flags.IsComponentsV2,
      components: [buildAttendanceMessageContainer(announcementContent, state, buttonConfig)],
      allowedMentions: buildAnnouncementAllowedMentions(announcementContent),
    });
    return;
  }

  if (
    (choice === "attend" && !buttonConfig.attendEnabled) ||
    (choice === "maybe" && !buttonConfig.maybeEnabled) ||
    (choice === "unavailable" && !buttonConfig.unavailableEnabled)
  ) {
    await interaction.reply({
      content: "That attendance option is currently disabled.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  const announcementContent = resolveAttendanceAnnouncementContent(
    record?.announcementContent,
    interaction.message,
  );

  const state = await getAttendanceState(messageId);
  const userId = interaction.user.id;
  const wasAttending = state.attending.has(userId);
  const wasMaybe = state.maybe.has(userId);
  const wasUnavailable = state.unavailable.has(userId);

  state.attending.delete(userId);
  state.maybe.delete(userId);
  state.unavailable.delete(userId);

  if (choice === "attend" && !wasAttending) {
    state.attending.add(userId);
  } else if (choice === "maybe" && !wasMaybe) {
    state.maybe.add(userId);
  } else if (choice === "unavailable" && !wasUnavailable) {
    state.unavailable.add(userId);
  }

  try {
    await persistAttendanceState(messageId, state, {
      guildId: interaction.guildId ?? undefined,
      channelId: interaction.channelId ?? undefined,
      kind: (record?.kind as AttendanceKind | undefined) ?? "unknown",
      creatorUserId: record?.creatorUserId ?? undefined,
      announcementContent,
      setupThreadId: record?.setupThreadId ?? undefined,
      buttonConfig,
    });
  } catch (err) {
    logger.warn("[EventFormatWizard] Failed to persist attendance update", err);
  }

  await interaction.update({
    flags: MessageFlagsBitField.Flags.IsComponentsV2,
    components: [buildAttendanceMessageContainer(announcementContent, state, buttonConfig)],
    allowedMentions: buildAnnouncementAllowedMentions(announcementContent),
  });
}

/**
 * @description Handles event attendance modal for interaction handling.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleEventAttendanceModal(
  interaction: ModalSubmitInteraction,
): Promise<void> {
  if (!interaction.customId.startsWith(`${EVENT_ATTENDANCE_MODAL_PREFIX}:`)) {
    return;
  }

  const [, modeRaw, messageId] = interaction.customId.split(":");
  const mode =
    modeRaw === "labels" ||
    modeRaw === "emojis" ||
    modeRaw === "announcement" ||
    modeRaw === "add_button"
      ? modeRaw
      : null;

  if (!mode || !messageId) {
    await interaction.reply({
      content: "Missing target message.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  const record = await ensureAttendanceSetupRecord(messageId, interaction);
  if (!record) {
    await interaction.reply({
      content: "Could not load event control panel data right now. Try again in a few seconds.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  if (!canManageAttendanceSetup(record, interaction.user.id)) {
    await interaction.reply({
      content: "Only the event creator can customize these buttons.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  const currentConfig = getAttendanceButtonConfig(record ?? undefined);
  let buttonConfig: AttendanceButtonConfig = currentConfig;

  if (mode === "add_button") {
    if (currentConfig.extraButtons.length >= MAX_EXTRA_ATTENDANCE_BUTTONS) {
      await interaction.reply({
        content: `You already have the maximum of ${MAX_EXTRA_ATTENDANCE_BUTTONS} extra buttons.`,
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

    buttonConfig = getAttendanceButtonConfig({
      ...currentConfig,
      extraButtons: [...currentConfig.extraButtons, newButton],
    });

    const state = await getAttendanceState(messageId);
    pruneAttendanceStateByConfig(state, buttonConfig);

    const announcementContent = getStoredAttendanceAnnouncementContent(record);
    const client = interaction.client as CustomClient;

    try {
      await persistAttendanceState(messageId, state, {
        guildId: record.guildId ?? undefined,
        channelId: record.channelId ?? undefined,
        kind: (record.kind as AttendanceKind | undefined) ?? "unknown",
        creatorUserId: record.creatorUserId ?? undefined,
        announcementContent,
        setupThreadId: record.setupThreadId ?? undefined,
        buttonConfig,
      });
      await updateAttendanceMessage(client, messageId, state, announcementContent, buttonConfig);
      await refreshControlPanelFromModal(
        interaction,
        messageId,
        record.creatorUserId || interaction.user.id,
        buttonConfig,
        record.setupThreadId ?? undefined,
      );
    } catch (err) {
      logger.warn("[EventFormatWizard] Failed to add extra attendance button", err);
      await interaction.reply({
        content: "Could not add that button right now. Check bot permissions and try again.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    await interaction.reply({
      content: [
        `Added extra button **${newButton.label}**.`,
        typeof newButton.maxSelections === "number"
          ? `Limit: ${newButton.maxSelections}.`
          : "Limit: none.",
        newButton.requiredRoleIds?.length
          ? `Required roles: ${newButton.requiredRoleIds.map((roleId) => `<@&${roleId}>`).join(", ")}.`
          : "Required roles: none.",
      ].join(" "),
      ephemeral: true,
      allowedMentions: { parse: [], roles: newButton.requiredRoleIds ?? [] },
    });
    autoDeleteReply(interaction);
    return;
  }

  if (mode === "announcement") {
    const updatedContent = interaction.fields.getTextInputValue("announcement_content").trim();
    if (!updatedContent) {
      await interaction.reply({
        content: "Message content cannot be empty.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    const state = await getAttendanceState(messageId);
    const client = interaction.client as CustomClient;
    const parsedEventTimeUnix = parseEventTimeUnixFromAnnouncementContent(updatedContent);
    const nextEventTimeUnix = parsedEventTimeUnix ?? record.eventTimeUnix;
    const reminderReset =
      typeof parsedEventTimeUnix === "number" && parsedEventTimeUnix !== record.eventTimeUnix
        ? null
        : undefined;

    try {
      await persistAttendanceState(messageId, state, {
        guildId: record.guildId ?? undefined,
        channelId: record.channelId ?? undefined,
        kind: (record.kind as AttendanceKind | undefined) ?? "unknown",
        creatorUserId: record.creatorUserId ?? undefined,
        announcementContent: updatedContent,
        setupThreadId: record.setupThreadId ?? undefined,
        eventTimeUnix: nextEventTimeUnix,
        reminder15SentAt: reminderReset,
        buttonConfig: currentConfig,
      });
      await updateAttendanceMessage(client, messageId, state, updatedContent, currentConfig);
    } catch (err) {
      logger.warn("[EventFormatWizard] Failed to update event message content", err);
      await interaction.reply({
        content: "Could not update the event message. Check bot permissions and try again.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    await interaction.reply({
      content: "Event message updated.",
      ephemeral: true,
      allowedMentions: { parse: [] },
    });
    autoDeleteReply(interaction);
    return;
  }

  if (mode === "labels") {
    const attendLabelInput = interaction.fields.getTextInputValue("attend_label");
    const maybeLabelInput = interaction.fields.getTextInputValue("maybe_label");
    const unavailableLabelInput = interaction.fields.getTextInputValue("unavailable_label");

    buttonConfig = getAttendanceButtonConfig({
      ...currentConfig,
      attendLabel: attendLabelInput,
      maybeLabel: maybeLabelInput,
      unavailableLabel: unavailableLabelInput,
    });
  } else {
    const attendEmojiInput = interaction.fields.getTextInputValue("attend_emoji");
    const maybeEmojiInput = interaction.fields.getTextInputValue("maybe_emoji");
    const unavailableEmojiInput = interaction.fields.getTextInputValue("unavailable_emoji");

    const normalizedAttendEmoji = sanitizeButtonEmoji(attendEmojiInput);
    const normalizedMaybeEmoji = sanitizeButtonEmoji(maybeEmojiInput);
    const normalizedUnavailableEmoji = sanitizeButtonEmoji(unavailableEmojiInput);

    if (normalizedAttendEmoji && !parseButtonEmoji(normalizedAttendEmoji)) {
      await interaction.reply({
        content: "Attending emoji looks invalid. Use a unicode emoji or custom emoji format `<:name:id>`.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    if (normalizedMaybeEmoji && !parseButtonEmoji(normalizedMaybeEmoji)) {
      await interaction.reply({
        content: "Might Make It emoji looks invalid. Use a unicode emoji or custom emoji format `<:name:id>`.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    if (normalizedUnavailableEmoji && !parseButtonEmoji(normalizedUnavailableEmoji)) {
      await interaction.reply({
        content: "Unavailable emoji looks invalid. Use a unicode emoji or custom emoji format `<:name:id>`.",
        ephemeral: true,
      });
      autoDeleteReply(interaction);
      return;
    }

    buttonConfig = getAttendanceButtonConfig({
      ...currentConfig,
      attendEmoji: normalizedAttendEmoji,
      maybeEmoji: normalizedMaybeEmoji,
      unavailableEmoji: normalizedUnavailableEmoji,
    });
  }

  const state = await getAttendanceState(messageId);
  pruneAttendanceStateByConfig(state, buttonConfig);

  const announcementContent = getStoredAttendanceAnnouncementContent(record);
  const client = interaction.client as CustomClient;

  try {
    await persistAttendanceState(messageId, state, {
      guildId: record.guildId ?? undefined,
      channelId: record.channelId ?? undefined,
      kind: (record.kind as AttendanceKind | undefined) ?? "unknown",
      creatorUserId: record.creatorUserId ?? undefined,
      announcementContent,
      setupThreadId: record.setupThreadId ?? undefined,
      buttonConfig,
    });
    await updateAttendanceMessage(client, messageId, state, announcementContent, buttonConfig);
    await refreshControlPanelFromModal(
      interaction,
      messageId,
      record.creatorUserId || interaction.user.id,
      buttonConfig,
      record.setupThreadId ?? undefined,
    );
  } catch (err) {
    logger.warn("[EventFormatWizard] Failed to apply attendance customization", err);
    await interaction.reply({
      content: "Could not apply customization. Check bot permissions and try again.",
      ephemeral: true,
    });
    autoDeleteReply(interaction);
    return;
  }

  await interaction.reply({
    content: mode === "labels" ? "Attendance labels updated." : "Attendance emojis updated.",
    ephemeral: true,
    allowedMentions: { parse: [] },
  });
  autoDeleteReply(interaction);
}
