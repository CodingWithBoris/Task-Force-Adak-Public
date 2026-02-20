/**
 * @file src/utils/ticTacToe.ts
 * @description Provides reusable tic tac toe utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";

export type TicTacToeMark = "X" | "O";
export type TicTacToeWinner = TicTacToeMark | "draw" | null;
type TicTacToeCell = TicTacToeMark | null;

export interface TicTacToeSession {
  id: string;
  guildId: string;
  channelId: string;
  messageId?: string;
  xUserId: string;
  oUserId: string | null;
  board: TicTacToeCell[];
  current: TicTacToeMark;
  winner: TicTacToeWinner;
  expiresAt: number;
}

export interface TicTacToeMoveResult {
  ok: boolean;
  error?: string;
  session: TicTacToeSession;
}

const SESSION_TTL_MS = 20 * 60 * 1000;
const TIC_TAC_TOE_DEFAULT_STYLES = {
  x: ButtonStyle.Danger,
  o: ButtonStyle.Success,
} as const;
const TIC_TAC_TOE_COLORBLIND_STYLES = {
  x: ButtonStyle.Primary,
  o: ButtonStyle.Secondary,
} as const;
const WIN_LINES: Array<[number, number, number]> = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
const sessions = new Map<string, TicTacToeSession>();

/**
 * @description Handles expired sessions for shared utility behavior.
 * @returns Completes after applying side effects for this routine.
 */
function purgeExpiredSessions(): void {
  const now = Date.now();
  for (const [sessionId, session] of sessions.entries()) {
    if (session.expiresAt <= now) {
      sessions.delete(sessionId);
    }
  }
}

/**
 * @description Handles session id for shared utility behavior.
 * @returns Returns the computed result for this routine.
 */
function makeSessionId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * @description Resolves turn user id for shared utility behavior.
 * @param session - Input session required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function getTurnUserId(session: TicTacToeSession): string | null {
  return session.current === "X" ? session.xUserId : session.oUserId;
}

/**
 * @description Resolves winner for shared utility behavior.
 * @param board - Input board required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function findWinner(board: TicTacToeCell[]): TicTacToeMark | null {
  for (const [a, b, c] of WIN_LINES) {
    const mark = board[a];
    if (mark && mark === board[b] && mark === board[c]) {
      return mark;
    }
  }
  return null;
}

/**
 * @description Creates tic tac toe session for shared utility behavior.
 * @param guildId - Input guild id required to create the required output.
 * @param channelId - Input channel id required to create the required output.
 * @param xUserId - Input x user id required to create the required output.
 * @param oUserId - Input o user id required to create the required output.
 * @returns Returns the computed result for this routine.
 */
export function createTicTacToeSession(
  guildId: string,
  channelId: string,
  xUserId: string,
  oUserId: string | null
): TicTacToeSession {
  purgeExpiredSessions();

  const id = makeSessionId();
  const session: TicTacToeSession = {
    id,
    guildId,
    channelId,
    xUserId,
    oUserId,
    board: Array<TicTacToeCell>(9).fill(null),
    current: "X",
    winner: null,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };

  sessions.set(id, session);
  return session;
}

/**
 * @description Retrieves tic tac toe session for shared utility behavior.
 * @param sessionId - Input session id required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getTicTacToeSession(sessionId: string): TicTacToeSession | null {
  purgeExpiredSessions();
  return sessions.get(sessionId) ?? null;
}

/**
 * @description Applies tic tac toe session message for shared utility behavior.
 * @param sessionId - Input session id required to apply the requested change.
 * @param messageId - Input message id required to apply the requested change.
 * @returns Completes after applying side effects for this routine.
 */
export function setTicTacToeSessionMessage(sessionId: string, messageId: string): void {
  const session = sessions.get(sessionId);
  if (!session) return;

  session.messageId = messageId;
  session.expiresAt = Date.now() + SESSION_TTL_MS;
}

/**
 * @description Applies tic tac toe move for shared utility behavior.
 * @param session - Input session required to apply the requested change.
 * @param userId - Input user id required to apply the requested change.
 * @param cellIndex - Input cell index required to apply the requested change.
 * @returns Returns the computed result for this routine.
 */
export function applyTicTacToeMove(
  session: TicTacToeSession,
  userId: string,
  cellIndex: number
): TicTacToeMoveResult {
  if (session.winner) {
    return { ok: false, error: "This game is already finished.", session };
  }

  if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex > 8) {
    return { ok: false, error: "That move is invalid.", session };
  }

  if (session.current === "O" && !session.oUserId) {
    if (userId === session.xUserId) {
      return {
        ok: false,
        error: "Waiting for another player to join as O.",
        session,
      };
    }
    session.oUserId = userId;
  }

  const turnUserId = getTurnUserId(session);
  if (!turnUserId) {
    return { ok: false, error: "Waiting for an opponent to join.", session };
  }

  if (turnUserId !== userId) {
    return { ok: false, error: "It is not your turn.", session };
  }

  if (session.board[cellIndex]) {
    return { ok: false, error: "That slot is already taken.", session };
  }

  session.board[cellIndex] = session.current;
  const winner = findWinner(session.board);

  if (winner) {
    session.winner = winner;
  } else if (session.board.every((cell) => cell !== null)) {
    session.winner = "draw";
  } else {
    session.current = session.current === "X" ? "O" : "X";
  }

  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return { ok: true, session };
}

/**
 * @description Builds tic tac toe content for shared utility behavior.
 * @param session - Input session required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildTicTacToeContent(session: TicTacToeSession): string {
  const players = [
    `X: <@${session.xUserId}>`,
    `O: ${session.oUserId ? `<@${session.oUserId}>` : "Waiting for opponent"}`,
  ];

  let status = "";
  if (session.winner === "draw") {
    status = "Result: Draw.";
  } else if (session.winner === "X") {
    status = `Winner: <@${session.xUserId}> (X)`;
  } else if (session.winner === "O") {
    status = `Winner: ${session.oUserId ? `<@${session.oUserId}>` : "O"} (O)`;
  } else {
    const turnUserId = getTurnUserId(session);
    status = turnUserId
      ? `Turn: <@${turnUserId}> (${session.current})`
      : "Turn: Waiting for player O to join.";
  }

  return ["# Tic-Tac-Toe", ...players, status].join("\n");
}

/**
 * @description Builds tic tac toe components for shared utility behavior.
 * @param session - Input session required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildTicTacToeComponents(
  session: TicTacToeSession,
  colorBlindMode = false,
): ActionRowBuilder<ButtonBuilder>[] {
  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  const gameEnded = Boolean(session.winner);
  const styles = colorBlindMode ? TIC_TAC_TOE_COLORBLIND_STYLES : TIC_TAC_TOE_DEFAULT_STYLES;

  for (let row = 0; row < 3; row += 1) {
    const actionRow = new ActionRowBuilder<ButtonBuilder>();

    for (let col = 0; col < 3; col += 1) {
      const index = row * 3 + col;
      const mark = session.board[index];
      const button = new ButtonBuilder().setCustomId(`ttt:${session.id}:${index}`);

      if (mark === "X") {
        button.setLabel("X").setStyle(styles.x).setDisabled(true);
      } else if (mark === "O") {
        button.setLabel("O").setStyle(styles.o).setDisabled(true);
      } else {
        button
          .setLabel(String(index + 1))
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(gameEnded);
      }

      actionRow.addComponents(button);
    }

    rows.push(actionRow);
  }

  return rows;
}

/**
 * @description Removes tic tac toe session for shared utility behavior.
 * @param sessionId - Input session id required to remove the required data.
 * @returns Completes after applying side effects for this routine.
 */
export function closeTicTacToeSession(sessionId: string): void {
  sessions.delete(sessionId);
}
