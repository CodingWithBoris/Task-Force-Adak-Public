/**
 * @file src/interactions/modals/hangmanModals.ts
 * @description Defines interaction handling for hangman modals, mapping Discord component behavior to TF-A game logic.
 */
import { ModalSubmitInteraction } from "discord.js";
import {
  applyHangmanLetterGuess,
  applyHangmanWordGuess,
  buildHangmanComponents,
  buildHangmanContent,
  getHangmanSession,
} from "../../utils/hangman";

const HANGMAN_REPLY_DELETE_MS = 1000;

/**
 * @description Schedules hangman modal reply cleanup for interaction handling.
 * @param interaction - Input interaction required to apply side effects.
 * @returns Completes after applying side effects for this routine.
 */
function autoDeleteHangmanModalReply(interaction: ModalSubmitInteraction): void {
  setTimeout(() => {
    void interaction.deleteReply().catch(() => null);
  }, HANGMAN_REPLY_DELETE_MS);
}

/**
 * @description Handles hangman modal interactions.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleHangmanModal(interaction: ModalSubmitInteraction): Promise<void> {
  const [prefix, mode, sessionId] = interaction.customId.split(":");
  if (prefix !== "hangman_modal" || !mode || !sessionId) {
    return;
  }

  const session = getHangmanSession(sessionId);
  if (!session) {
    await interaction.reply({
      content: "This Hangman game expired. Start a new one with /hangman.",
      ephemeral: true,
    });
    autoDeleteHangmanModalReply(interaction);
    return;
  }

  const channel = interaction.channel;
  if (!channel || !("messages" in channel) || !session.messageId) {
    await interaction.reply({
      content: "Could not update this Hangman game message.",
      ephemeral: true,
    });
    autoDeleteHangmanModalReply(interaction);
    return;
  }

  const result =
    mode === "letter"
      ? applyHangmanLetterGuess(session, interaction.user.id, interaction.fields.getTextInputValue("letter"))
      : mode === "word"
        ? applyHangmanWordGuess(session, interaction.user.id, interaction.fields.getTextInputValue("word"))
        : { ok: false, error: "Unsupported Hangman modal action.", session };

  if (!result.ok) {
    await interaction.reply({
      content: result.error ?? "Could not apply that Hangman guess.",
      ephemeral: true,
    });
    autoDeleteHangmanModalReply(interaction);
    return;
  }

  await interaction.deferReply({ ephemeral: true });
  try {
    const message = await channel.messages.fetch(session.messageId);
    await message.edit({
      content: buildHangmanContent(session),
      components: buildHangmanComponents(session),
      allowedMentions: { parse: [] },
    });

    await interaction.editReply({
      content: "Hangman updated.",
      allowedMentions: { parse: [] },
    });
    autoDeleteHangmanModalReply(interaction);
  } catch {
    await interaction.editReply({
      content: "Could not update this Hangman game message.",
      allowedMentions: { parse: [] },
    });
    autoDeleteHangmanModalReply(interaction);
  }
}
