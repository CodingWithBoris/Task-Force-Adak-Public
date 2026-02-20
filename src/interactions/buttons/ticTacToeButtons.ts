/**
 * @file src/interactions/buttons/ticTacToeButtons.ts
 * @description Defines interaction handling for tic tac toe buttons, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { ButtonInteraction } from "discord.js";
import UserStatsModel from "../../base/schemas/UserStats";
import { isAnyColorBlindModeEnabled } from "../../utils/gamePreferences";
import logger from "../../utils/logger";
import {
  applyTicTacToeMove,
  buildTicTacToeComponents,
  buildTicTacToeContent,
  closeTicTacToeSession,
  getTicTacToeSession,
  TicTacToeSession,
} from "../../utils/ticTacToe";

type TicTacToeTotals = {
  wins: number;
  losses: number;
  draws: number;
};

/**
 * @description Retrieves empty totals for interaction handling.
 * @returns Returns the computed result for this routine.
 */
function emptyTotals(): TicTacToeTotals {
  return { wins: 0, losses: 0, draws: 0 };
}

/**
 * @description Builds result line for interaction handling.
 * @param session - Input session required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildResultLine(session: TicTacToeSession): string {
  if (session.winner === "draw") {
    return "Result: Draw.";
  }

  if (session.winner === "X") {
    return `Result: <@${session.xUserId}> won as X.`;
  }

  if (session.winner === "O" && session.oUserId) {
    return `Result: <@${session.oUserId}> won as O.`;
  }

  return "Result: Completed.";
}

/**
 * @description Handles scoreboard content for interaction handling.
 * @param session - Input session required to run this routine.
 * @param totals - Input totals required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function buildScoreboardContent(
  session: TicTacToeSession,
  totals: Map<string, TicTacToeTotals>
): string {
  const lines: string[] = [];
  lines.push("# Tic-Tac-Toe Scoreboard");
  lines.push(buildResultLine(session));
  lines.push("");

  const userIds = session.oUserId
    ? [session.xUserId, session.oUserId]
    : [session.xUserId];

  for (const userId of userIds) {
    const row = totals.get(userId) ?? emptyTotals();
    lines.push(`<@${userId}> | W: ${row.wins} | L: ${row.losses} | D: ${row.draws}`);
  }

  return lines.join("\n");
}

/**
 * @description Handles outcome stats for interaction handling.
 * @param session - Input session required to run this routine.
 * @returns Returns the computed result for this routine.
 */
async function applyOutcomeStats(
  session: TicTacToeSession
): Promise<Map<string, TicTacToeTotals>> {
  const userIds = session.oUserId
    ? [session.xUserId, session.oUserId]
    : [session.xUserId];

  if (session.winner === "draw") {
    await Promise.all(
      userIds.map((userId) =>
        UserStatsModel.updateOne(
          { guildId: session.guildId, userId },
          {
            $setOnInsert: { guildId: session.guildId, userId },
            $inc: { ticTacToeDraws: 1 },
          },
          { upsert: true }
        )
      )
    );
  } else if (session.winner === "X") {
    await UserStatsModel.updateOne(
      { guildId: session.guildId, userId: session.xUserId },
      {
        $setOnInsert: { guildId: session.guildId, userId: session.xUserId },
        $inc: { ticTacToeWins: 1 },
      },
      { upsert: true }
    );

    if (session.oUserId) {
      await UserStatsModel.updateOne(
        { guildId: session.guildId, userId: session.oUserId },
        {
          $setOnInsert: { guildId: session.guildId, userId: session.oUserId },
          $inc: { ticTacToeLosses: 1 },
        },
        { upsert: true }
      );
    }
  } else if (session.winner === "O" && session.oUserId) {
    await UserStatsModel.updateOne(
      { guildId: session.guildId, userId: session.oUserId },
      {
        $setOnInsert: { guildId: session.guildId, userId: session.oUserId },
        $inc: { ticTacToeWins: 1 },
      },
      { upsert: true }
    );

    await UserStatsModel.updateOne(
      { guildId: session.guildId, userId: session.xUserId },
      {
        $setOnInsert: { guildId: session.guildId, userId: session.xUserId },
        $inc: { ticTacToeLosses: 1 },
      },
      { upsert: true }
    );
  }

  const docs = await UserStatsModel.find({
    guildId: session.guildId,
    userId: { $in: userIds },
  })
    .select("userId ticTacToeWins ticTacToeLosses ticTacToeDraws")
    .lean();

  const totals = new Map<string, TicTacToeTotals>();
  for (const doc of docs) {
    totals.set(doc.userId, {
      wins: Number(doc.ticTacToeWins ?? 0),
      losses: Number(doc.ticTacToeLosses ?? 0),
      draws: Number(doc.ticTacToeDraws ?? 0),
    });
  }

  return totals;
}

/**
 * @description Handles tic tac toe button for interaction handling.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleTicTacToeButton(interaction: ButtonInteraction): Promise<void> {
  const [prefix, sessionId, indexRaw] = interaction.customId.split(":");
  if (prefix !== "ttt" || !sessionId || indexRaw === undefined) {
    return;
  }

  if (interaction.user.bot) {
    await interaction.reply({
      content: "Bots cannot play tic-tac-toe.",
      ephemeral: true,
    });
    return;
  }

  const session = getTicTacToeSession(sessionId);
  if (!session) {
    await interaction.reply({
      content: "This tic-tac-toe game expired. Start a new one with /tictactoe.",
      ephemeral: true,
    });
    return;
  }

  if (session.messageId && interaction.message.id !== session.messageId) {
    await interaction.reply({
      content: "This tic-tac-toe board is no longer active.",
      ephemeral: true,
    });
    return;
  }

  const move = Number(indexRaw);
  const result = applyTicTacToeMove(session, interaction.user.id, move);
  if (!result.ok) {
    await interaction.reply({
      content: result.error ?? "That move could not be applied.",
      ephemeral: true,
    });
    return;
  }

  if (session.winner) {
    await interaction.deferUpdate().catch(() => null);
    closeTicTacToeSession(session.id);

    let totals = new Map<string, TicTacToeTotals>();
    try {
      totals = await applyOutcomeStats(session);
    } catch (err) {
      logger.error("[TicTacToe] Failed to apply game outcome stats", err);
    }

    await interaction.message.delete().catch(() => null);

    const channel = interaction.channel;
    if (channel && "send" in channel) {
      const mentioned = session.oUserId
        ? [session.xUserId, session.oUserId]
        : [session.xUserId];
      await channel
        .send({
          content: buildScoreboardContent(session, totals),
          allowedMentions: { users: mentioned, roles: [], parse: [] },
        })
        .catch(() => null);
    }

    return;
  }

  const colorBlindMode = await isAnyColorBlindModeEnabled(
    [session.xUserId, session.oUserId ?? ""].filter(Boolean),
  );
  await interaction.update({
    content: buildTicTacToeContent(session),
    components: buildTicTacToeComponents(session, colorBlindMode),
  });
}
