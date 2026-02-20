/**
 * @file src/interactions/buttons/triviaButtons.ts
 * @description Defines interaction handling for trivia buttons, mapping Discord component behavior to TF-A game logic.
 */
import { ButtonInteraction } from "discord.js";
import {
  advanceTriviaQuestion,
  applyTriviaAnswer,
  buildTriviaComponents,
  buildTriviaContent,
  canEndTriviaSession,
  closeTriviaSession,
  getTriviaSession,
  restartTriviaSession,
} from "../../utils/trivia";

const TRIVIA_REPLY_DELETE_MS = 1000;

/**
 * @description Schedules trivia button reply cleanup for interaction handling.
 * @param interaction - Input interaction required to apply side effects.
 * @returns Completes after applying side effects for this routine.
 */
function autoDeleteTriviaButtonReply(interaction: ButtonInteraction): void {
  setTimeout(() => {
    void interaction.deleteReply().catch(() => null);
  }, TRIVIA_REPLY_DELETE_MS);
}

/**
 * @description Handles trivia button interactions.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleTriviaButton(interaction: ButtonInteraction): Promise<void> {
  const [prefix, action, sessionId, optionRaw] = interaction.customId.split(":");
  if (prefix !== "trivia" || !action || !sessionId) {
    return;
  }

  if (interaction.user.bot) {
    await interaction.reply({
      content: "Bots cannot play Trivia.",
      ephemeral: true,
    });
    autoDeleteTriviaButtonReply(interaction);
    return;
  }

  const session = getTriviaSession(sessionId);
  if (!session) {
    await interaction.reply({
      content: "This Trivia game expired. Start a new one with /trivia.",
      ephemeral: true,
    });
    autoDeleteTriviaButtonReply(interaction);
    return;
  }

  if (session.messageId && interaction.message.id !== session.messageId) {
    await interaction.reply({
      content: "This Trivia board is no longer active.",
      ephemeral: true,
    });
    autoDeleteTriviaButtonReply(interaction);
    return;
  }

  if (action === "answer") {
    const answerIndex = Number(optionRaw);
    const result = applyTriviaAnswer(session, interaction.user.id, answerIndex);
    if (!result.ok) {
      await interaction.reply({
        content: result.error ?? "That answer could not be applied.",
        ephemeral: true,
      });
      autoDeleteTriviaButtonReply(interaction);
      return;
    }

    await interaction.update({
      content: buildTriviaContent(session),
      components: buildTriviaComponents(session),
      allowedMentions: { parse: [] },
    });
    return;
  }

  if (action === "next") {
    const result = advanceTriviaQuestion(session, interaction.user.id);
    if (!result.ok) {
      await interaction.reply({
        content: result.error ?? "Could not load the next question.",
        ephemeral: true,
      });
      autoDeleteTriviaButtonReply(interaction);
      return;
    }

    await interaction.update({
      content: buildTriviaContent(session),
      components: buildTriviaComponents(session),
      allowedMentions: { parse: [] },
    });
    return;
  }

  if (action === "new") {
    const restart = restartTriviaSession(session, interaction.user.id);
    if (!restart.ok) {
      await interaction.reply({
        content: restart.error ?? "Could not start a new Trivia game.",
        ephemeral: true,
      });
      autoDeleteTriviaButtonReply(interaction);
      return;
    }

    await interaction.update({
      content: buildTriviaContent(session),
      components: buildTriviaComponents(session),
      allowedMentions: { parse: [] },
    });
    return;
  }

  if (action === "end") {
    const permissionError = canEndTriviaSession(session, interaction.user.id);
    if (permissionError) {
      await interaction.reply({
        content: permissionError,
        ephemeral: true,
      });
      autoDeleteTriviaButtonReply(interaction);
      return;
    }

    closeTriviaSession(session.id);
    await interaction.update({
      content: [
        "# Trivia",
        `Player: <@${session.playerUserId}>`,
        `Final Score: ${session.score}/${session.questionsAnswered}`,
        "Status: Game ended.",
      ].join("\n"),
      components: [],
      allowedMentions: { parse: [] },
    });
  }
}
