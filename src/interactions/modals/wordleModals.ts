/**
 * @file src/interactions/modals/wordleModals.ts
 * @description Defines interaction handling for wordle modals, mapping Discord component behavior to TF-A game logic.
 */
import { ModalSubmitInteraction } from "discord.js";
import {
  applyWordleGuess,
  buildWordleBoardAttachment,
  buildWordleComponents,
  buildWordleContent,
  getWordleSession,
} from "../../utils/wordle";
import { isColorBlindModeEnabled } from "../../utils/gamePreferences";

const WORDLE_REPLY_DELETE_MS = 1000;

/**
 * @description Schedules wordle modal reply cleanup for interaction handling.
 * @param interaction - Input interaction required to apply side effects.
 * @returns Completes after applying side effects for this routine.
 */
function autoDeleteWordleModalReply(interaction: ModalSubmitInteraction): void {
  setTimeout(() => {
    void interaction.deleteReply().catch(() => null);
  }, WORDLE_REPLY_DELETE_MS);
}

/**
 * @description Handles wordle modal interactions.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleWordleModal(interaction: ModalSubmitInteraction): Promise<void> {
  const [prefix, mode, sessionId] = interaction.customId.split(":");
  if (prefix !== "wordle_modal" || mode !== "guess" || !sessionId) {
    return;
  }

  const session = getWordleSession(sessionId);
  if (!session) {
    await interaction.reply({
      content: "This Wordle game expired. Start a new one with /wordle.",
      ephemeral: true,
    });
    autoDeleteWordleModalReply(interaction);
    return;
  }

  const channel = interaction.channel;
  if (!channel || !("messages" in channel) || !session.messageId) {
    await interaction.reply({
      content: "Could not update this Wordle game message.",
      ephemeral: true,
    });
    autoDeleteWordleModalReply(interaction);
    return;
  }

  const result = applyWordleGuess(
    session,
    interaction.user.id,
    interaction.fields.getTextInputValue("word_guess"),
  );
  if (!result.ok) {
    await interaction.reply({
      content: result.error ?? "Could not apply that Wordle guess.",
      ephemeral: true,
    });
    autoDeleteWordleModalReply(interaction);
    return;
  }

  await interaction.deferReply({ ephemeral: true });
  try {
    const message = await channel.messages.fetch(session.messageId);
    const colorBlindMode = await isColorBlindModeEnabled(session.playerUserId);
    await message.edit({
      content: buildWordleContent(session),
      components: buildWordleComponents(session),
      files: [buildWordleBoardAttachment(session, colorBlindMode)],
      attachments: [],
      allowedMentions: { parse: [] },
    });

    await interaction.editReply({
      content: "Wordle updated.",
      allowedMentions: { parse: [] },
    });
    autoDeleteWordleModalReply(interaction);
  } catch {
    await interaction.editReply({
      content: "Could not update this Wordle game message.",
      allowedMentions: { parse: [] },
    });
    autoDeleteWordleModalReply(interaction);
  }
}
