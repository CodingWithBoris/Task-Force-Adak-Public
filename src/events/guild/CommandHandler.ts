/**
 * @file src/events/guild/CommandHandler.ts
 * @description Handles the command handler event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { Events, Interaction, CacheType, Collection } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import Event from "../../base/classes/Event";
import Command from "../../base/classes/Command";
import { handleModerationButton } from "../../interactions/buttons/moderationButtons";
import { handleModerationModal } from "../../interactions/modals/moderationModals";
import { handleTicketButton } from "../../interactions/buttons/ticketButtons";
import { handleTicketModal } from "../../interactions/modals/ticketModals";
import { handleTicketSelect } from "../../interactions/selects/ticketSelect";
import { handleTicketCloseReasonModal } from "../../interactions/modals/ticketCloseReasonModal";
import { handleUniformButton } from "../../interactions/buttons/uniformButtons";
import { handleEquipmentButton } from "../../interactions/buttons/equipmentButtons";
import { handleInfoButton } from "../../interactions/buttons/infoButtons";
import { handleInfoAnnouncementsSelect } from "../../interactions/selects/infoAnnouncementsSelect";
import { handleEventPanelButton } from "../../interactions/buttons/eventButtons";
import { handleHelpButton } from "../../interactions/buttons/helpButtons";
import { handleOfficerDocumentsButton } from "../../interactions/buttons/officerDocumentsButtons";
import { handleRgeRequestButton } from "../../interactions/buttons/rgeRequestButtons";
import { handleCaseReviewButton } from "../../interactions/buttons/caseReviewButtons";
import { handleCaseForumButton } from "../../interactions/buttons/caseForumButtons";
import { handleLoreTheaterButton } from "../../interactions/buttons/loreTheaterButtons";
import { handleTicTacToeButton } from "../../interactions/buttons/ticTacToeButtons";
import { handleConnect4Button } from "../../interactions/buttons/connect4Buttons";
import { handleHangmanButton } from "../../interactions/buttons/hangmanButtons";
import { handleTriviaButton } from "../../interactions/buttons/triviaButtons";
import { handleWordleButton } from "../../interactions/buttons/wordleButtons";
import { handleIdleButton } from "../../interactions/buttons/idleButtons";
import { handleChessButton } from "../../interactions/buttons/chessButtons";
import { handleHangmanModal } from "../../interactions/modals/hangmanModals";
import { handleWordleModal } from "../../interactions/modals/wordleModals";
import { handleChessModal } from "../../interactions/modals/chessModals";
import {
  handleEventAttendanceModal,
  handleEventAttendanceButton,
  handleEventFormatWizardButton,
  handleEventFormatWizardFieldModal,
  handleEventFormatWizardModal,
  handleEventFormatWizardSelect,
  handleEventFormatWizardTimeModal,
} from "../../interactions/eventFormatWizard";
import {
  APPLICATION_ASSIGN_PREFIX,
  APPLICATION_ASSIGN_SELECT_PREFIX,
  APPLICATION_BUTTON_IDS,
  APPLICATION_MODAL_IDS,
  handleApplicationAssignmentButton,
  handleApplicationAssignmentSelect,
  handleApplicationButton,
  handleApplicationModalSubmit,
} from "../../interactions/modals/application";
import {
  EVENT_REQUEST_FORMAT_BUTTON_ID,
  handleEventRequestFormatButton,
} from "../../interactions/buttons/eventRequestFormatButton";
import { handleRepostButton } from "../../interactions/buttons/repostButtons";
import { handleRgeTagSelect } from "../../interactions/selects/rgeTagSelect";
import logger from "../../utils/logger";
import { buildMessagePayload } from "../../utils/messages";
import ErrorHandler from "../../utils/ErrorHandler";

export default class CommandHandler extends Event {
    /**
 * @description Initializes CommandHandler with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.InteractionCreate,
      description: "Handles slash commands and moderation actions.",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
async Execute(interaction: Interaction<CacheType>): Promise<void> {
    if (interaction.isAutocomplete()) {
      const command = this.client.commands.get(interaction.commandName);
      if (!command) {
        try {
          await interaction.respond([]);
        } catch (err) {
          logger.error("Autocomplete failed to respond for unknown command", err);
        }
        return;
      }

      try {
        await command.AutoComplete(interaction);
      } catch (ex) {
        logger.error("Autocomplete failed", ex);
        try {
          await interaction.respond([]);
        } catch (err) {
          logger.error("Autocomplete failed to respond after error", err);
        }
      }
      return;
    }

    const applicationButtonIds = Object.values(APPLICATION_BUTTON_IDS);
    const applicationModalIds = Object.values(APPLICATION_MODAL_IDS);
    // --- Slash commands (your existing code kept here) ---
    if (interaction.isChatInputCommand()) {
      const command: Command = this.client.commands.get(
        interaction.commandName
      )!;

      if (!command) {
        await interaction.reply({
          ...buildMessagePayload({
            tone: "error",
            title: "Command Not Found",
            body: "Command not found.",
          }),
          ephemeral: true,
        });
        this.client.commands.delete(interaction.commandName);
        return;
      }

      const { cooldowns } = this.client;
      if (!cooldowns.has(command.name))
        cooldowns.set(command.name, new Collection());

      const now = Date.now();
      const timestamps = cooldowns.get(command.name)!;
      const cooldownAmount = (command.cooldown || 3) * 1000;

      if (
        timestamps.has(interaction.user.id) &&
        now < (timestamps.get(interaction.user.id) || 0) + cooldownAmount
      ) {
        await interaction.reply({
          ...buildMessagePayload({
            tone: "warning",
            title: "Slow Down",
            body: `Please wait another \`${(((timestamps.get(interaction.user.id) || 0) + cooldownAmount - now) / 1000).toFixed(1)}\` seconds before using \`${command.name}\` again.`,
          }),
          ephemeral: true,
        });
        return;
      }

      timestamps.set(interaction.user.id, now);
      setTimeout(() => timestamps.delete(interaction.user.id), cooldownAmount);

      let subCommandKey = "";

      try {
        const subCommandGroup = interaction.options.getSubcommandGroup(false);
        const subCommandName = interaction.options.getSubcommand(false);
        subCommandKey = `${interaction.commandName}${
          subCommandGroup ? `.${subCommandGroup}` : ""
        }.${subCommandName || ""}`;
        const subCmd = this.client.subCommands.get(subCommandKey);
        if (subCmd) {
          await subCmd.Execute(interaction);
        } else {
          await command.Execute(interaction);
        }
      } catch (ex) {
        await ErrorHandler.handleInteractionError(ex as Error, interaction, {
          subCommand: subCommandKey || undefined,
          guildId: interaction.guildId,
          channelId: interaction.channelId,
        });
      }
      return;
    }

    // --- Delegation ---
    if (interaction.isButton() && interaction.customId.startsWith("mod_")) {
      return handleModerationButton(this.client, interaction);
    }

    if (interaction.isButton() && interaction.customId.startsWith("officer_docs:")) {
      await handleOfficerDocumentsButton(this.client, interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("help_nav:")) {
      await handleHelpButton(this.client, interaction);
      return;
    }

    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("mod_")
    ) {
      return handleModerationModal(this.client, interaction);
    }

    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("event_format_wizard_time_modal:")
    ) {
      await handleEventFormatWizardTimeModal(interaction);
      return;
    }

    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("event_format_wizard_modal:")
    ) {
      await handleEventFormatWizardModal(interaction);
      return;
    }

    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("event_format_wizard_field_modal:")
    ) {
      await handleEventFormatWizardFieldModal(interaction);
      return;
    }

    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("event_attendance_modal:")
    ) {
      await handleEventAttendanceModal(interaction);
      return;
    }

    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("hangman_modal:")
    ) {
      await handleHangmanModal(interaction);
      return;
    }

    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("wordle_modal:")
    ) {
      await handleWordleModal(interaction);
      return;
    }

    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("chess_modal:")
    ) {
      await handleChessModal(interaction);
      return;
    }

    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === "ticket_select"
    ) {
      return handleTicketSelect(interaction);
    }

    if (
      interaction.isUserSelectMenu() &&
      interaction.customId.startsWith("event_format_wizard:")
    ) {
      await handleEventFormatWizardSelect(interaction);
      return;
    }
    if (
      interaction.isMentionableSelectMenu() &&
      interaction.customId.startsWith("event_format_wizard:")
    ) {
      await handleEventFormatWizardSelect(interaction);
      return;
    }
    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === "info_announcements_select"
    ) {
      return handleInfoAnnouncementsSelect(this.client, interaction);
    }
    if (
      interaction.isStringSelectMenu() &&
      interaction.customId.startsWith("event_format_wizard:")
    ) {
      await handleEventFormatWizardSelect(interaction);
      return;
    }
    if (interaction.isStringSelectMenu() && interaction.customId.startsWith("rge_tags:")) {
      return handleRgeTagSelect(this.client, interaction);
    }

    if (interaction.isButton() && interaction.customId.startsWith("info_")) {
      await handleInfoButton(this.client, interaction);
      return;
    }

    if (interaction.isButton() && applicationButtonIds.includes(interaction.customId)) {
      await handleApplicationButton(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith(APPLICATION_ASSIGN_PREFIX)) {
      await handleApplicationAssignmentButton(this.client, interaction);
      return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId.startsWith(APPLICATION_ASSIGN_SELECT_PREFIX)) {
      await handleApplicationAssignmentSelect(this.client, interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("event_panel:")) {
      await handleEventPanelButton(this.client, interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("event_format_wizard:")) {
      await handleEventFormatWizardButton(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("event_attendance:")) {
      await handleEventAttendanceButton(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("rge_request:")) {
      await handleRgeRequestButton(this.client, interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("case_review:")) {
      await handleCaseReviewButton(this.client, interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("case_forum:")) {
      await handleCaseForumButton(this.client, interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("lore_theater:")) {
      await handleLoreTheaterButton(this.client, interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId === EVENT_REQUEST_FORMAT_BUTTON_ID) {
      await handleEventRequestFormatButton(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("uniform_")) {
      await handleUniformButton(this.client, interaction);
      return;
    }
    if (interaction.isButton() && interaction.customId.startsWith("equipment_show_")) {
      await handleEquipmentButton(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("repost_")) {
      await handleRepostButton(this.client, interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("ttt:")) {
      await handleTicTacToeButton(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("c4:")) {
      await handleConnect4Button(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("hangman:")) {
      await handleHangmanButton(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("trivia:")) {
      await handleTriviaButton(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("wordle:")) {
      await handleWordleButton(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("idle:")) {
      await handleIdleButton(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith("chess:")) {
      await handleChessButton(interaction);
      return;
    }

    // Ticket buttons (customIds start with "ticket_")
    if (interaction.isButton() && interaction.customId.startsWith("ticket_")) {
      await handleTicketButton(this.client, interaction);
      return;
    }

    // Ticket modal submits
    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("ticket_modal_")
    ) {
      return handleTicketModal(this.client, interaction);
    }

    // Close-with-reason modal
    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("ticket_close_reason_modal_")
    ) {
      return handleTicketCloseReasonModal(this.client, interaction);
    }

    if (interaction.isModalSubmit() && applicationModalIds.includes(interaction.customId)) {
      return handleApplicationModalSubmit(this.client, interaction);
    }
  }
}
