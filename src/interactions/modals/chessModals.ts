/**
 * @file src/interactions/modals/chessModals.ts
 * @description Defines interaction handling for chess modals, mapping Discord component behavior to TF-A game logic.
 */
import { ModalSubmitInteraction } from "discord.js";
import {
  applyChessMove,
  buildChessBoardAttachment,
  buildChessComponents,
  buildChessContent,
  canRefreshChessSession,
  closeChessSession,
  getChessSession,
  isChessSessionEnded,
} from "../../utils/chess";

const CHESS_REPLY_DELETE_MS = 1000;

/**
 * @description Schedules chess modal reply cleanup for interaction handling.
 * @param interaction - Input interaction required to apply side effects.
 * @returns Completes after applying side effects for this routine.
 */
function autoDeleteChessModalReply(interaction: ModalSubmitInteraction): void {
  setTimeout(() => {
    void interaction.deleteReply().catch(() => null);
  }, CHESS_REPLY_DELETE_MS);
}

/**
 * @description Handles chess modal interactions.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleChessModal(interaction: ModalSubmitInteraction): Promise<void> {
  const [prefix, mode, sessionId] = interaction.customId.split(":");
  if (prefix !== "chess_modal" || mode !== "move" || !sessionId) {
    return;
  }

  const session = getChessSession(sessionId);
  if (!session) {
    await interaction.reply({
      content: "This chess game expired. Start a new one with /chess.",
      ephemeral: true,
    });
    autoDeleteChessModalReply(interaction);
    return;
  }

  const permissionError = canRefreshChessSession(session, interaction.user.id);
  if (permissionError) {
    await interaction.reply({
      content: permissionError,
      ephemeral: true,
    });
    autoDeleteChessModalReply(interaction);
    return;
  }

  const channel = interaction.channel;
  if (!channel || !("messages" in channel) || !session.messageId) {
    await interaction.reply({
      content: "Could not update this chess game message.",
      ephemeral: true,
    });
    autoDeleteChessModalReply(interaction);
    return;
  }

  const result = applyChessMove(
    session,
    interaction.user.id,
    interaction.fields.getTextInputValue("move"),
  );
  if (!result.ok) {
    await interaction.reply({
      content: result.error ?? "Could not apply that chess move.",
      ephemeral: true,
    });
    autoDeleteChessModalReply(interaction);
    return;
  }

  await interaction.deferReply({ ephemeral: true });
  try {
    const message = await channel.messages.fetch(session.messageId);
    await message.edit({
      content: buildChessContent(session),
      components: buildChessComponents(session),
      files: [buildChessBoardAttachment(session)],
      attachments: [],
      allowedMentions: { parse: [] },
    });

    if (isChessSessionEnded(session)) {
      closeChessSession(session.id);
    }

    await interaction.editReply({
      content: "Chess updated.",
      allowedMentions: { parse: [] },
    });
    autoDeleteChessModalReply(interaction);
  } catch {
    await interaction.editReply({
      content: "Could not update this chess game message.",
      allowedMentions: { parse: [] },
    });
    autoDeleteChessModalReply(interaction);
  }
}
