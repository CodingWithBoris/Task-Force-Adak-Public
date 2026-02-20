/**
 * @file src/utils/connect4.ts
 * @description Provides reusable connect4 utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { createCanvas } from "@napi-rs/canvas";
import { ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle } from "discord.js";

export type Connect4Disc = "R" | "Y";
export type Connect4Winner = Connect4Disc | "draw" | null;
type Connect4Cell = Connect4Disc | null;
type Connect4Markers = {
  red: string;
  yellow: string;
  empty: string;
};
type Connect4DiscColors = {
  red: string;
  yellow: string;
  empty: string;
};
type Connect4Rgb = {
  r: number;
  g: number;
  b: number;
};

export interface Connect4Session {
  id: string;
  guildId: string;
  channelId: string;
  messageId?: string;
  redUserId: string;
  yellowUserId: string | null;
  board: Connect4Cell[][];
  current: Connect4Disc;
  winner: Connect4Winner;
  expiresAt: number;
}

export interface Connect4MoveResult {
  ok: boolean;
  error?: string;
  session: Connect4Session;
}

const ROWS = 6;
const COLS = 7;
const SESSION_TTL_MS = 20 * 60 * 1000;
const CONNECT4_DEFAULT_MARKERS: Connect4Markers = {
  red: "\u{1F534}",
  yellow: "\u{1F535}",
  empty: "\u26AA",
};
const CONNECT4_COLORBLIND_MARKERS: Connect4Markers = {
  red: "\u{1F53A}",
  yellow: "\u{1F537}",
  empty: "\u26AA",
};
const CONNECT4_DISC_COLORS_DEFAULT: Connect4DiscColors = {
  red: "#ef4444",
  yellow: "#facc15",
  empty: "#0f172a",
};
const CONNECT4_DISC_COLORS_COLORBLIND: Connect4DiscColors = {
  red: "#3b82f6",
  yellow: "#f97316",
  empty: "#0f172a",
};
const CONNECT4_IMAGE_PADDING_PX = 24;
const CONNECT4_IMAGE_FOOTER_PX = 56;
const CONNECT4_SLOT_SIZE_PX = 82;
const CONNECT4_SLOT_GAP_PX = 10;
const CONNECT4_SLOT_RADIUS_PX = 36;
const CONNECT4_BOARD_PANEL_COLOR = "#1d4ed8";
const CONNECT4_BOARD_PANEL_BORDER = "#60a5fa";
const CONNECT4_IMAGE_TEXT_COLOR = "#e2e8f0";
const sessions = new Map<string, Connect4Session>();

/**
 * @description Removes expired connect4 sessions.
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
 * @description Builds unique connect4 session id.
 * @returns Returns the computed result for this routine.
 */
function makeSessionId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * @description Resolves current turn user id.
 * @param session - Input session required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function getTurnUserId(session: Connect4Session): string | null {
  return session.current === "R" ? session.redUserId : session.yellowUserId;
}

/**
 * @description Resolves connect4 marker set.
 * @param colorBlindMode - Input color blind mode required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function getConnect4Markers(colorBlindMode: boolean): Connect4Markers {
  return colorBlindMode ? CONNECT4_COLORBLIND_MARKERS : CONNECT4_DEFAULT_MARKERS;
}

/**
 * @description Resolves connect4 disc colors.
 * @param colorBlindMode - Input color blind mode required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function getConnect4DiscColors(colorBlindMode: boolean): Connect4DiscColors {
  return colorBlindMode ? CONNECT4_DISC_COLORS_COLORBLIND : CONNECT4_DISC_COLORS_DEFAULT;
}

/**
 * @description Checks whether board is full.
 * @param board - Input board required to evaluate current condition.
 * @returns True when the check passes; otherwise false.
 */
function isBoardFull(board: Connect4Cell[][]): boolean {
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (!board[row][col]) return false;
    }
  }
  return true;
}

/**
 * @description Counts same-color discs from a starting point in one direction.
 * @param board - Input board required to evaluate runtime values.
 * @param row - Input row required to evaluate runtime values.
 * @param col - Input col required to evaluate runtime values.
 * @param dRow - Input d row required to evaluate runtime values.
 * @param dCol - Input d col required to evaluate runtime values.
 * @param disc - Input disc required to evaluate runtime values.
 * @returns Returns the computed result for this routine.
 */
function countDirection(
  board: Connect4Cell[][],
  row: number,
  col: number,
  dRow: number,
  dCol: number,
  disc: Connect4Disc,
): number {
  let count = 0;
  let currentRow = row + dRow;
  let currentCol = col + dCol;

  while (
    currentRow >= 0 &&
    currentRow < ROWS &&
    currentCol >= 0 &&
    currentCol < COLS &&
    board[currentRow][currentCol] === disc
  ) {
    count += 1;
    currentRow += dRow;
    currentCol += dCol;
  }

  return count;
}

/**
 * @description Checks whether the latest move creates a connect4.
 * @param board - Input board required to evaluate current condition.
 * @param row - Input row required to evaluate current condition.
 * @param col - Input col required to evaluate current condition.
 * @param disc - Input disc required to evaluate current condition.
 * @returns True when the check passes; otherwise false.
 */
function hasConnect4(
  board: Connect4Cell[][],
  row: number,
  col: number,
  disc: Connect4Disc,
): boolean {
  const directions: Array<[number, number]> = [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ];

  for (const [dRow, dCol] of directions) {
    const forward = countDirection(board, row, col, dRow, dCol, disc);
    const backward = countDirection(board, row, col, -dRow, -dCol, disc);
    if (1 + forward + backward >= 4) {
      return true;
    }
  }

  return false;
}

/**
 * @description Finds first open row in a column from bottom to top.
 * @param board - Input board required to resolve runtime values.
 * @param col - Input col required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function findOpenRow(board: Connect4Cell[][], col: number): number {
  for (let row = ROWS - 1; row >= 0; row -= 1) {
    if (!board[row][col]) return row;
  }
  return -1;
}

/**
 * @description Creates connect4 session.
 * @param guildId - Input guild id required to create the required output.
 * @param channelId - Input channel id required to create the required output.
 * @param redUserId - Input red user id required to create the required output.
 * @param yellowUserId - Input yellow user id required to create the required output.
 * @returns Returns the computed result for this routine.
 */
export function createConnect4Session(
  guildId: string,
  channelId: string,
  redUserId: string,
  yellowUserId: string | null,
): Connect4Session {
  purgeExpiredSessions();

  const id = makeSessionId();
  const session: Connect4Session = {
    id,
    guildId,
    channelId,
    redUserId,
    yellowUserId,
    board: Array.from({ length: ROWS }, () => Array<Connect4Cell>(COLS).fill(null)),
    current: "R",
    winner: null,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };

  sessions.set(id, session);
  return session;
}

/**
 * @description Retrieves connect4 session.
 * @param sessionId - Input session id required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getConnect4Session(sessionId: string): Connect4Session | null {
  purgeExpiredSessions();
  return sessions.get(sessionId) ?? null;
}

/**
 * @description Applies connect4 session message id.
 * @param sessionId - Input session id required to apply the requested change.
 * @param messageId - Input message id required to apply the requested change.
 * @returns Completes after applying side effects for this routine.
 */
export function setConnect4SessionMessage(sessionId: string, messageId: string): void {
  const session = sessions.get(sessionId);
  if (!session) return;

  session.messageId = messageId;
  session.expiresAt = Date.now() + SESSION_TTL_MS;
}

/**
 * @description Applies connect4 move.
 * @param session - Input session required to apply the requested change.
 * @param userId - Input user id required to apply the requested change.
 * @param columnIndex - Input column index required to apply the requested change.
 * @returns Returns the computed result for this routine.
 */
export function applyConnect4Move(
  session: Connect4Session,
  userId: string,
  columnIndex: number,
): Connect4MoveResult {
  if (session.winner) {
    return { ok: false, error: "This game is already finished.", session };
  }

  if (!Number.isInteger(columnIndex) || columnIndex < 0 || columnIndex >= COLS) {
    return { ok: false, error: "That column is invalid.", session };
  }

  if (session.current === "Y" && !session.yellowUserId) {
    if (userId === session.redUserId) {
      return {
        ok: false,
        error: "Waiting for another player to join as blue.",
        session,
      };
    }
    session.yellowUserId = userId;
  }

  const turnUserId = getTurnUserId(session);
  if (!turnUserId) {
    return { ok: false, error: "Waiting for an opponent to join.", session };
  }

  if (turnUserId !== userId) {
    return { ok: false, error: "It is not your turn.", session };
  }

  const openRow = findOpenRow(session.board, columnIndex);
  if (openRow < 0) {
    return { ok: false, error: "That column is full.", session };
  }

  const disc = session.current;
  session.board[openRow][columnIndex] = disc;

  if (hasConnect4(session.board, openRow, columnIndex, disc)) {
    session.winner = disc;
  } else if (isBoardFull(session.board)) {
    session.winner = "draw";
  } else {
    session.current = session.current === "R" ? "Y" : "R";
  }

  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return { ok: true, session };
}

/**
 * @description Builds connect4 board display lines.
 * @param session - Input session required to build outgoing data.
 * @returns Returns the computed result for this routine.
 */
function buildBoardLines(session: Connect4Session, colorBlindMode = false): string[] {
  const markers = getConnect4Markers(colorBlindMode);
  const displayRows = session.board.map((row) =>
    row
      .map((cell) => {
        if (cell === "R") return markers.red;
        if (cell === "Y") return markers.yellow;
        return markers.empty;
      })
      .join(""),
  );

  return [...displayRows, "1\uFE0F\u20E32\uFE0F\u20E33\uFE0F\u20E34\uFE0F\u20E35\uFE0F\u20E36\uFE0F\u20E37\uFE0F\u20E3"];
}

/**
 * @description Resolves connect4 move count.
 * @param session - Input session required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function getMoveCount(session: Connect4Session): number {
  let count = 0;
  for (const row of session.board) {
    for (const cell of row) {
      if (cell) count += 1;
    }
  }
  return count;
}

/**
 * @description Resolves rgb color from hex color.
 * @param hex - Input hex required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function parseHexColor(hex: string): Connect4Rgb {
  const normalized = hex.replace("#", "").trim();
  if (normalized.length !== 6) {
    return { r: 0, g: 0, b: 0 };
  }

  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);

  return {
    r: Number.isFinite(r) ? r : 0,
    g: Number.isFinite(g) ? g : 0,
    b: Number.isFinite(b) ? b : 0,
  };
}

/**
 * @description Resolves mixed rgb color.
 * @param base - Input base required to resolve runtime values.
 * @param target - Input target required to resolve runtime values.
 * @param amount - Input amount required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function mixRgb(base: Connect4Rgb, target: Connect4Rgb, amount: number): Connect4Rgb {
  const t = Math.max(0, Math.min(1, amount));
  return {
    r: Math.round(base.r + (target.r - base.r) * t),
    g: Math.round(base.g + (target.g - base.g) * t),
    b: Math.round(base.b + (target.b - base.b) * t),
  };
}

/**
 * @description Resolves rgba color string.
 * @param rgb - Input rgb required to resolve runtime values.
 * @param alpha - Input alpha required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function rgba(rgb: Connect4Rgb, alpha = 1): string {
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

/**
 * @description Draws connect4 disc visuals.
 * @param ctx - Input ctx required to draw outgoing data.
 * @param centerX - Input center x required to draw outgoing data.
 * @param centerY - Input center y required to draw outgoing data.
 * @param cell - Input cell required to draw outgoing data.
 * @param discColors - Input disc colors required to draw outgoing data.
 * @returns Completes after applying side effects for this routine.
 */
function drawConnect4Disc(
  ctx: any,
  centerX: number,
  centerY: number,
  cell: Connect4Cell,
  discColors: Connect4DiscColors,
): void {
  const radius = CONNECT4_SLOT_RADIUS_PX;
  const isEmpty = cell === null;
  const baseColor = cell === "R" ? discColors.red : cell === "Y" ? discColors.yellow : discColors.empty;
  const baseRgb = parseHexColor(baseColor);
  const lightRgb = mixRgb(baseRgb, { r: 255, g: 255, b: 255 }, isEmpty ? 0.12 : 0.36);
  const darkRgb = mixRgb(baseRgb, { r: 0, g: 0, b: 0 }, isEmpty ? 0.45 : 0.42);
  const rimRgb = mixRgb(baseRgb, { r: 255, g: 255, b: 255 }, isEmpty ? 0.18 : 0.28);
  const innerRgb = mixRgb(baseRgb, { r: 0, g: 0, b: 0 }, isEmpty ? 0.2 : 0.18);

  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.closePath();
  if (!isEmpty) {
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 3;
  }

  const discGradient = ctx.createRadialGradient(
    centerX - radius * 0.35,
    centerY - radius * 0.45,
    radius * 0.12,
    centerX,
    centerY,
    radius,
  );
  discGradient.addColorStop(0, rgba(lightRgb, 0.98));
  discGradient.addColorStop(0.58, rgba(baseRgb, 1));
  discGradient.addColorStop(1, rgba(darkRgb, 1));
  ctx.fillStyle = discGradient;
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.strokeStyle = rgba(rimRgb, isEmpty ? 0.35 : 0.85);
  ctx.lineWidth = isEmpty ? 2.5 : 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(centerX, centerY, radius * 0.74, 0, Math.PI * 2);
  ctx.closePath();
  ctx.strokeStyle = rgba(innerRgb, isEmpty ? 0.42 : 0.55);
  ctx.lineWidth = 2;
  ctx.stroke();

  if (!isEmpty) {
    ctx.beginPath();
    ctx.ellipse(
      centerX - radius * 0.2,
      centerY - radius * 0.3,
      radius * 0.36,
      radius * 0.2,
      -0.4,
      0,
      Math.PI * 2,
    );
    ctx.closePath();
    ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(centerX, centerY + radius * 0.06, radius * 0.72, Math.PI * 0.2, Math.PI * 0.82);
    ctx.strokeStyle = "rgba(0, 0, 0, 0.2)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

/**
 * @description Builds connect4 board image attachment.
 * @param session - Input session required to build outgoing data.
 * @param colorBlindMode - Input color blind mode required to build outgoing data.
 * @returns Returns the computed result for this routine.
 */
export function buildConnect4BoardAttachment(
  session: Connect4Session,
  colorBlindMode = false,
): AttachmentBuilder {
  const boardWidth = COLS * CONNECT4_SLOT_SIZE_PX + (COLS - 1) * CONNECT4_SLOT_GAP_PX;
  const boardHeight = ROWS * CONNECT4_SLOT_SIZE_PX + (ROWS - 1) * CONNECT4_SLOT_GAP_PX;
  const canvasWidth = boardWidth + CONNECT4_IMAGE_PADDING_PX * 2;
  const canvasHeight = boardHeight + CONNECT4_IMAGE_PADDING_PX * 2 + CONNECT4_IMAGE_FOOTER_PX;
  const discColors = getConnect4DiscColors(colorBlindMode);

  const canvas = createCanvas(canvasWidth, canvasHeight);
  const ctx = canvas.getContext("2d");

  const gradient = ctx.createLinearGradient(0, 0, 0, canvasHeight);
  gradient.addColorStop(0, "#0f172a");
  gradient.addColorStop(1, "#111827");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const boardX = CONNECT4_IMAGE_PADDING_PX - 6;
  const boardY = CONNECT4_IMAGE_PADDING_PX - 6;
  const boardPanelWidth = boardWidth + 12;
  const boardPanelHeight = boardHeight + 12;
  ctx.fillStyle = CONNECT4_BOARD_PANEL_COLOR;
  ctx.fillRect(boardX, boardY, boardPanelWidth, boardPanelHeight);
  ctx.strokeStyle = CONNECT4_BOARD_PANEL_BORDER;
  ctx.lineWidth = 3;
  ctx.strokeRect(boardX, boardY, boardPanelWidth, boardPanelHeight);

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const cell = session.board[row][col];
      const centerX =
        CONNECT4_IMAGE_PADDING_PX + col * (CONNECT4_SLOT_SIZE_PX + CONNECT4_SLOT_GAP_PX) + CONNECT4_SLOT_SIZE_PX / 2;
      const centerY =
        CONNECT4_IMAGE_PADDING_PX + row * (CONNECT4_SLOT_SIZE_PX + CONNECT4_SLOT_GAP_PX) + CONNECT4_SLOT_SIZE_PX / 2;
      drawConnect4Disc(ctx, centerX, centerY, cell, discColors);
    }
  }

  const labelsY = CONNECT4_IMAGE_PADDING_PX + boardHeight + 32;
  ctx.fillStyle = CONNECT4_IMAGE_TEXT_COLOR;
  ctx.font = "700 24px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  for (let col = 0; col < COLS; col += 1) {
    const labelX =
      CONNECT4_IMAGE_PADDING_PX + col * (CONNECT4_SLOT_SIZE_PX + CONNECT4_SLOT_GAP_PX) + CONNECT4_SLOT_SIZE_PX / 2;
    ctx.fillText(String(col + 1), labelX, labelsY);
  }

  const buffer = canvas.toBuffer("image/png");
  return new AttachmentBuilder(buffer, {
    name: `connect4-board-${session.id}-${getMoveCount(session)}.png`,
  });
}

/**
 * @description Builds connect4 content.
 * @param session - Input session required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildConnect4Content(session: Connect4Session, colorBlindMode = false): string {
  const markers = getConnect4Markers(colorBlindMode);
  const players = [
    `${markers.red}: <@${session.redUserId}>`,
    `${markers.yellow}: ${session.yellowUserId ? `<@${session.yellowUserId}>` : "Waiting for opponent"}`,
  ];

  let status = "";
  if (session.winner === "draw") {
    status = "Result: Draw.";
  } else if (session.winner === "R") {
    status = `Winner: <@${session.redUserId}> (${markers.red})`;
  } else if (session.winner === "Y") {
    status = `Winner: ${session.yellowUserId ? `<@${session.yellowUserId}>` : markers.yellow} (${markers.yellow})`;
  } else {
    const turnUserId = getTurnUserId(session);
    status = turnUserId
      ? `Turn: <@${turnUserId}> (${session.current === "R" ? markers.red : markers.yellow})`
      : `Turn: Waiting for player ${markers.yellow} to join.`;
  }

  return ["# Connect 4", ...players, status].join("\n");
}

/**
 * @description Builds connect4 components.
 * @param session - Input session required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildConnect4Components(
  session: Connect4Session,
): ActionRowBuilder<ButtonBuilder>[] {
  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  const gameEnded = Boolean(session.winner);

  const firstRow = new ActionRowBuilder<ButtonBuilder>();
  const secondRow = new ActionRowBuilder<ButtonBuilder>();

  for (let col = 0; col < COLS; col += 1) {
    const columnFull = Boolean(session.board[0][col]);
    const button = new ButtonBuilder()
      .setCustomId(`c4:${session.id}:${col}`)
      .setLabel(String(col + 1))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(gameEnded || columnFull);

    if (col < 4) {
      firstRow.addComponents(button);
    } else {
      secondRow.addComponents(button);
    }
  }

  rows.push(firstRow, secondRow);
  return rows;
}

/**
 * @description Removes connect4 session.
 * @param sessionId - Input session id required to remove the required data.
 * @returns Completes after applying side effects for this routine.
 */
export function closeConnect4Session(sessionId: string): void {
  sessions.delete(sessionId);
}

