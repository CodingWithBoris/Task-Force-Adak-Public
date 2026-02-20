/**
 * @file src/interactions/buttons/connect4Buttons.ts
 * @description Defines interaction handling for connect4 buttons, mapping Discord component behavior to TF-A game logic.
 */
import { ButtonInteraction } from "discord.js";
import { isAnyColorBlindModeEnabled } from "../../utils/gamePreferences";
import {
  applyConnect4Move,
  buildConnect4BoardAttachment,
  buildConnect4Components,
  buildConnect4Content,
  closeConnect4Session,
  getConnect4Session,
} from "../../utils/connect4";

/**
 * @description Handles connect4 button interactions.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleConnect4Button(interaction: ButtonInteraction): Promise<void> {
  const [prefix, sessionId, columnRaw] = interaction.customId.split(":");
  if (prefix !== "c4" || !sessionId || columnRaw === undefined) {
    return;
  }

  if (interaction.user.bot) {
    await interaction.reply({
      content: "Bots cannot play Connect 4.",
      ephemeral: true,
    });
    return;
  }

  const session = getConnect4Session(sessionId);
  if (!session) {
    await interaction.reply({
      content: "This Connect 4 game expired. Start a new one with /connect4.",
      ephemeral: true,
    });
    return;
  }

  if (session.messageId && interaction.message.id !== session.messageId) {
    await interaction.reply({
      content: "This Connect 4 board is no longer active.",
      ephemeral: true,
    });
    return;
  }

  const column = Number(columnRaw);
  const result = applyConnect4Move(session, interaction.user.id, column);
  if (!result.ok) {
    await interaction.reply({
      content: result.error ?? "That move could not be applied.",
      ephemeral: true,
    });
    return;
  }

  const colorBlindMode = await isAnyColorBlindModeEnabled(
    [session.redUserId, session.yellowUserId ?? ""].filter(Boolean),
  );
  await interaction.update({
    content: buildConnect4Content(session, colorBlindMode),
    components: buildConnect4Components(session),
    files: [buildConnect4BoardAttachment(session, colorBlindMode)],
    attachments: [],
    allowedMentions: { parse: [] },
  });

  if (session.winner) {
    closeConnect4Session(session.id);
  }
}
