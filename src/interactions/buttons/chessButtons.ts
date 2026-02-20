/**
 * @file src/interactions/buttons/chessButtons.ts
 * @description Defines interaction handling for chess buttons, mapping Discord component behavior to TF-A game logic.
 */
import {
  ActionRowBuilder,
  ButtonInteraction,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} from "discord.js";
import {
  applyChessResign,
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
 * @description Schedules chess button reply cleanup for interaction handling.
 * @param interaction - Input interaction required to apply side effects.
 * @returns Completes after applying side effects for this routine.
 */
function autoDeleteChessButtonReply(interaction: ButtonInteraction): void {
  setTimeout(() => {
    void interaction.deleteReply().catch(() => null);
  }, CHESS_REPLY_DELETE_MS);
}

/**
 * @description Builds chess move modal for interaction handling.
 * @param sessionId - Input session id required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildChessMoveModal(sessionId: string): ModalBuilder {
  const moveInput = new TextInputBuilder()
    .setCustomId("move")
    .setLabel("Chess Move")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMinLength(2)
    .setMaxLength(12)
    .setPlaceholder("Examples: e2e4, Nf3, O-O, e7e8q");

  return new ModalBuilder()
    .setCustomId(`chess_modal:move:${sessionId}`)
    .setTitle("Chess: Make Move")
    .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(moveInput));
}

/**
 * @description Handles chess button interactions.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleChessButton(interaction: ButtonInteraction): Promise<void> {
  const [prefix, action, sessionId] = interaction.customId.split(":");
  if (prefix !== "chess" || !action || !sessionId) {
    return;
  }

  if (interaction.user.bot) {
    await interaction.reply({
      content: "Bots cannot play chess.",
      ephemeral: true,
    });
    autoDeleteChessButtonReply(interaction);
    return;
  }

  const session = getChessSession(sessionId);
  if (!session) {
    await interaction.reply({
      content: "This chess game expired. Start a new one with /chess.",
      ephemeral: true,
    });
    autoDeleteChessButtonReply(interaction);
    return;
  }

  if (session.messageId && interaction.message.id !== session.messageId) {
    await interaction.reply({
      content: "This chess board is no longer active.",
      ephemeral: true,
    });
    autoDeleteChessButtonReply(interaction);
    return;
  }

  if (action === "move") {
    if (isChessSessionEnded(session)) {
      await interaction.reply({
        content: "This chess game is already finished.",
        ephemeral: true,
      });
      autoDeleteChessButtonReply(interaction);
      return;
    }

    const permissionError = canRefreshChessSession(session, interaction.user.id);
    if (permissionError) {
      await interaction.reply({
        content: permissionError,
        ephemeral: true,
      });
      autoDeleteChessButtonReply(interaction);
      return;
    }

    await interaction.showModal(buildChessMoveModal(session.id));
    return;
  }

  if (action === "refresh") {
    const permissionError = canRefreshChessSession(session, interaction.user.id);
    if (permissionError) {
      await interaction.reply({
        content: permissionError,
        ephemeral: true,
      });
      autoDeleteChessButtonReply(interaction);
      return;
    }

    await interaction.update({
      content: buildChessContent(session),
      components: buildChessComponents(session),
      files: [buildChessBoardAttachment(session)],
      attachments: [],
      allowedMentions: { parse: [] },
    });
    return;
  }

  if (action === "resign") {
    const result = applyChessResign(session, interaction.user.id);
    if (!result.ok) {
      await interaction.reply({
        content: result.error ?? "Could not apply resignation.",
        ephemeral: true,
      });
      autoDeleteChessButtonReply(interaction);
      return;
    }

    await interaction.update({
      content: buildChessContent(session),
      components: buildChessComponents(session),
      files: [buildChessBoardAttachment(session)],
      attachments: [],
      allowedMentions: { parse: [] },
    });
    closeChessSession(session.id);
    return;
  }

  await interaction.reply({
    content: "Unsupported chess action.",
    ephemeral: true,
  });
  autoDeleteChessButtonReply(interaction);
}
