/**
 * @file src/interactions/buttons/wordleButtons.ts
 * @description Defines interaction handling for wordle buttons, mapping Discord component behavior to TF-A game logic.
 */
import {
  ActionRowBuilder,
  ButtonInteraction,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} from "discord.js";
import {
  buildWordleBoardAttachment,
  buildWordleComponents,
  buildWordleContent,
  canEndWordleSession,
  closeWordleSession,
  getWordleSession,
  restartWordleSession,
} from "../../utils/wordle";
import { isColorBlindModeEnabled } from "../../utils/gamePreferences";

const WORDLE_REPLY_DELETE_MS = 1000;

/**
 * @description Schedules wordle button reply cleanup for interaction handling.
 * @param interaction - Input interaction required to apply side effects.
 * @returns Completes after applying side effects for this routine.
 */
function autoDeleteWordleButtonReply(interaction: ButtonInteraction): void {
  setTimeout(() => {
    void interaction.deleteReply().catch(() => null);
  }, WORDLE_REPLY_DELETE_MS);
}

/**
 * @description Builds wordle guess modal for interaction handling.
 * @param sessionId - Input session id required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildWordleGuessModal(sessionId: string): ModalBuilder {
  const wordInput = new TextInputBuilder()
    .setCustomId("word_guess")
    .setLabel("5-Letter Guess")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMinLength(5)
    .setMaxLength(5)
    .setPlaceholder("Enter a 5-letter word");

  return new ModalBuilder()
    .setCustomId(`wordle_modal:guess:${sessionId}`)
    .setTitle("Wordle: Guess")
    .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(wordInput));
}

/**
 * @description Handles wordle button interactions.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleWordleButton(interaction: ButtonInteraction): Promise<void> {
  const [prefix, action, sessionId] = interaction.customId.split(":");
  if (prefix !== "wordle" || !action || !sessionId) {
    return;
  }

  if (interaction.user.bot) {
    await interaction.reply({
      content: "Bots cannot play Wordle.",
      ephemeral: true,
    });
    autoDeleteWordleButtonReply(interaction);
    return;
  }

  const session = getWordleSession(sessionId);
  if (!session) {
    await interaction.reply({
      content: "This Wordle game expired. Start a new one with /wordle.",
      ephemeral: true,
    });
    autoDeleteWordleButtonReply(interaction);
    return;
  }

  if (session.messageId && interaction.message.id !== session.messageId) {
    await interaction.reply({
      content: "This Wordle board is no longer active.",
      ephemeral: true,
    });
    autoDeleteWordleButtonReply(interaction);
    return;
  }

  if (action === "guess") {
    await interaction.showModal(buildWordleGuessModal(session.id));
    return;
  }

  if (action === "new") {
    const restart = restartWordleSession(session, interaction.user.id);
    if (!restart.ok) {
      await interaction.reply({
        content: restart.error ?? "Could not start a new Wordle word.",
        ephemeral: true,
      });
      autoDeleteWordleButtonReply(interaction);
      return;
    }

    const colorBlindMode = await isColorBlindModeEnabled(session.playerUserId);
    await interaction.update({
      content: buildWordleContent(session),
      components: buildWordleComponents(session),
      files: [buildWordleBoardAttachment(session, colorBlindMode)],
      attachments: [],
      allowedMentions: { parse: [] },
    });
    return;
  }

  if (action === "end") {
    const permissionError = canEndWordleSession(session, interaction.user.id);
    if (permissionError) {
      await interaction.reply({
        content: permissionError,
        ephemeral: true,
      });
      autoDeleteWordleButtonReply(interaction);
      return;
    }

    closeWordleSession(session.id);
    const colorBlindMode = await isColorBlindModeEnabled(session.playerUserId);
    await interaction.update({
      content: [
        "# Wordle",
        `Player: <@${session.playerUserId}>`,
        `Status: Game ended. The word was **${session.word}**.`,
      ].join("\n"),
      components: [],
      files: [buildWordleBoardAttachment(session, colorBlindMode)],
      attachments: [],
      allowedMentions: { parse: [] },
    });
  }
}
