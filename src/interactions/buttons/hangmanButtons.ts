/**
 * @file src/interactions/buttons/hangmanButtons.ts
 * @description Defines interaction handling for hangman buttons, mapping Discord component behavior to TF-A game logic.
 */
import {
  ActionRowBuilder,
  ButtonInteraction,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} from "discord.js";
import {
  buildHangmanComponents,
  buildHangmanContent,
  canEndHangmanSession,
  closeHangmanSession,
  getHangmanSession,
  restartHangmanSession,
} from "../../utils/hangman";

const HANGMAN_REPLY_DELETE_MS = 1000;

/**
 * @description Schedules hangman button reply cleanup for interaction handling.
 * @param interaction - Input interaction required to apply side effects.
 * @returns Completes after applying side effects for this routine.
 */
function autoDeleteHangmanButtonReply(interaction: ButtonInteraction): void {
  setTimeout(() => {
    void interaction.deleteReply().catch(() => null);
  }, HANGMAN_REPLY_DELETE_MS);
}

/**
 * @description Builds hangman letter modal for interaction handling.
 * @param sessionId - Input session id required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildHangmanLetterModal(sessionId: string): ModalBuilder {
  const letterInput = new TextInputBuilder()
    .setCustomId("letter")
    .setLabel("Letter")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMinLength(1)
    .setMaxLength(1)
    .setPlaceholder("A-Z");

  return new ModalBuilder()
    .setCustomId(`hangman_modal:letter:${sessionId}`)
    .setTitle("Hangman: Guess Letter")
    .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(letterInput));
}

/**
 * @description Builds hangman word modal for interaction handling.
 * @param sessionId - Input session id required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildHangmanWordModal(sessionId: string): ModalBuilder {
  const wordInput = new TextInputBuilder()
    .setCustomId("word")
    .setLabel("Word Guess")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMinLength(1)
    .setMaxLength(32)
    .setPlaceholder("Type your full word guess");

  return new ModalBuilder()
    .setCustomId(`hangman_modal:word:${sessionId}`)
    .setTitle("Hangman: Guess Word")
    .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(wordInput));
}

/**
 * @description Handles hangman button interactions.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleHangmanButton(interaction: ButtonInteraction): Promise<void> {
  const [prefix, action, sessionId] = interaction.customId.split(":");
  if (prefix !== "hangman" || !action || !sessionId) {
    return;
  }

  if (interaction.user.bot) {
    await interaction.reply({
      content: "Bots cannot play Hangman.",
      ephemeral: true,
    });
    autoDeleteHangmanButtonReply(interaction);
    return;
  }

  const session = getHangmanSession(sessionId);
  if (!session) {
    await interaction.reply({
      content: "This Hangman game expired. Start a new one with /hangman.",
      ephemeral: true,
    });
    autoDeleteHangmanButtonReply(interaction);
    return;
  }

  if (session.messageId && interaction.message.id !== session.messageId) {
    await interaction.reply({
      content: "This Hangman board is no longer active.",
      ephemeral: true,
    });
    autoDeleteHangmanButtonReply(interaction);
    return;
  }

  if (action === "guess_letter") {
    await interaction.showModal(buildHangmanLetterModal(session.id));
    return;
  }

  if (action === "guess_word") {
    await interaction.showModal(buildHangmanWordModal(session.id));
    return;
  }

  if (action === "new") {
    const restart = restartHangmanSession(session, interaction.user.id);
    if (!restart.ok) {
      await interaction.reply({
        content: restart.error ?? "Could not start a new Hangman word.",
        ephemeral: true,
      });
      autoDeleteHangmanButtonReply(interaction);
      return;
    }

    await interaction.update({
      content: buildHangmanContent(session),
      components: buildHangmanComponents(session),
      allowedMentions: { parse: [] },
    });
    return;
  }

  if (action === "end") {
    const permissionError = canEndHangmanSession(session, interaction.user.id);
    if (permissionError) {
      await interaction.reply({
        content: permissionError,
        ephemeral: true,
      });
      autoDeleteHangmanButtonReply(interaction);
      return;
    }

    closeHangmanSession(session.id);
    await interaction.update({
      content: [
        "# Hangman",
        `Player: <@${session.playerUserId}>`,
        `Status: Game ended. The word was **${session.word}**.`,
      ].join("\n"),
      components: [],
      allowedMentions: { parse: [] },
    });
  }
}
