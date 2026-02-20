/**
 * @file src/utils/chess.ts
 * @description Provides reusable chess utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { createCanvas } from "@napi-rs/canvas";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
} from "discord.js";
import { Chess, Color, Move, PieceSymbol, Square } from "chess.js";

export type ChessGameStatus = "active" | "checkmate" | "draw" | "resigned";

export interface ChessSession {
  id: string;
  guildId: string;
  channelId: string;
  messageId?: string;
  whiteUserId: string;
  blackUserId: string | null;
  fen: string;
  status: ChessGameStatus;
  winnerUserId: string | null;
  resultReason: string | null;
  moveHistory: string[];
  lastMoveSan: string | null;
  lastMoveFrom: Square | null;
  lastMoveTo: Square | null;
  expiresAt: number;
}

export interface ChessMoveResult {
  ok: boolean;
  error?: string;
  session: ChessSession;
}

interface ChessParsedUciMove {
  from: Square;
  to: Square;
  promotion?: PieceSymbol;
}

interface ChessPieceTheme {
  lightSquare: string;
  darkSquare: string;
  coordinateText: string;
  boardBorder: string;
  boardShadow: string;
  whitePiece: string;
  blackPiece: string;
  whitePieceOutline: string;
  blackPieceOutline: string;
  lastMoveHighlight: string;
}

const SESSION_TTL_MS = 20 * 60 * 1000;
const CHESS_TILE_SIZE_PX = 86;
const CHESS_MARGIN_X_PX = 54;
const CHESS_MARGIN_Y_PX = 44;
const CHESS_BOARD_SIZE_PX = CHESS_TILE_SIZE_PX * 8;
const CHESS_CANVAS_WIDTH_PX = CHESS_BOARD_SIZE_PX + CHESS_MARGIN_X_PX * 2;
const CHESS_CANVAS_HEIGHT_PX = CHESS_BOARD_SIZE_PX + CHESS_MARGIN_Y_PX * 2;
const CHESS_THEME: ChessPieceTheme = {
  lightSquare: "#f8fafc",
  darkSquare: "#475569",
  coordinateText: "#cbd5e1",
  boardBorder: "#0f172a",
  boardShadow: "rgba(0, 0, 0, 0.25)",
  whitePiece: "#f8fafc",
  blackPiece: "#111827",
  whitePieceOutline: "#1e293b",
  blackPieceOutline: "#f1f5f9",
  lastMoveHighlight: "rgba(16, 185, 129, 0.35)",
};
const CHESS_PIECE_SYMBOLS: Record<Color, Record<PieceSymbol, string>> = {
  w: {
    k: "\u2654",
    q: "\u2655",
    r: "\u2656",
    b: "\u2657",
    n: "\u2658",
    p: "\u2659",
  },
  b: {
    k: "\u265A",
    q: "\u265B",
    r: "\u265C",
    b: "\u265D",
    n: "\u265E",
    p: "\u265F",
  },
};
const FILE_LABELS = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const RANK_LABELS = ["8", "7", "6", "5", "4", "3", "2", "1"] as const;
const sessions = new Map<string, ChessSession>();

/**
 * @description Removes expired chess sessions.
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
 * @description Builds unique chess session id.
 * @returns Returns the computed result for this routine.
 */
function makeSessionId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * @description Resolves chess engine for session state.
 * @param session - Input session required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function createEngineFromSession(session: ChessSession): Chess {
  return new Chess(session.fen);
}

/**
 * @description Resolves current turn user id for session state.
 * @param session - Input session required to resolve runtime values.
 * @param engine - Input engine required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function getTurnUserId(session: ChessSession, engine: Chess): string | null {
  return engine.turn() === "w" ? session.whiteUserId : session.blackUserId;
}

/**
 * @description Checks whether the provided user is currently a participant.
 * @param session - Input session required to evaluate current condition.
 * @param userId - Input user id required to evaluate current condition.
 * @returns True when the check passes; otherwise false.
 */
function isSessionPlayer(session: ChessSession, userId: string): boolean {
  return userId === session.whiteUserId || userId === session.blackUserId;
}

/**
 * @description Parses UCI move input for chess move handling.
 * @param moveInput - Input move input required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
function parseUciMove(moveInput: string): ChessParsedUciMove | null {
  const normalized = moveInput.trim().toLowerCase().replace(/\s+/g, "");
  const match = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(normalized);
  if (!match) return null;

  const parsed: ChessParsedUciMove = {
    from: match[1] as Square,
    to: match[2] as Square,
  };
  if (match[3]) {
    parsed.promotion = match[3] as PieceSymbol;
  }

  return parsed;
}

/**
 * @description Resolves draw reason from engine state.
 * @param engine - Input engine required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function getDrawReason(engine: Chess): string {
  if (engine.isStalemate()) return "Stalemate.";
  if (engine.isThreefoldRepetition()) return "Draw by repetition.";
  if (engine.isInsufficientMaterial()) return "Draw by insufficient material.";
  if (engine.isDrawByFiftyMoves()) return "Draw by 50-move rule.";
  return "Draw.";
}

/**
 * @description Resolves square coordinates for board rendering.
 * @param square - Input square required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function squareToCoordinates(square: Square): { fileIndex: number; rankIndex: number } {
  const fileChar = square[0] ?? "a";
  const rankChar = square[1] ?? "1";
  const fileIndex = Math.max(0, Math.min(7, fileChar.charCodeAt(0) - 97));
  const rankIndex = Math.max(0, Math.min(7, 8 - Number(rankChar)));
  return { fileIndex, rankIndex };
}

/**
 * @description Draws board coordinates for board rendering.
 * @param ctx - Input ctx required to draw outgoing data.
 * @returns Completes after applying side effects for this routine.
 */
function drawCoordinates(ctx: ReturnType<ReturnType<typeof createCanvas>["getContext"]>): void {
  ctx.fillStyle = CHESS_THEME.coordinateText;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 20px Arial";

  for (let fileIndex = 0; fileIndex < FILE_LABELS.length; fileIndex += 1) {
    const x = CHESS_MARGIN_X_PX + fileIndex * CHESS_TILE_SIZE_PX + CHESS_TILE_SIZE_PX / 2;
    const label = FILE_LABELS[fileIndex];
    ctx.fillText(label, x, CHESS_MARGIN_Y_PX / 2);
    ctx.fillText(label, x, CHESS_CANVAS_HEIGHT_PX - CHESS_MARGIN_Y_PX / 2);
  }

  ctx.textAlign = "center";
  for (let rankIndex = 0; rankIndex < RANK_LABELS.length; rankIndex += 1) {
    const y = CHESS_MARGIN_Y_PX + rankIndex * CHESS_TILE_SIZE_PX + CHESS_TILE_SIZE_PX / 2;
    const label = RANK_LABELS[rankIndex];
    ctx.fillText(label, CHESS_MARGIN_X_PX / 2, y);
    ctx.fillText(label, CHESS_CANVAS_WIDTH_PX - CHESS_MARGIN_X_PX / 2, y);
  }
}

/**
 * @description Draws chess board and pieces for board rendering.
 * @param session - Input session required to draw outgoing data.
 * @returns Returns the computed result for this routine.
 */
function drawChessBoard(session: ChessSession): Buffer {
  const canvas = createCanvas(CHESS_CANVAS_WIDTH_PX, CHESS_CANVAS_HEIGHT_PX);
  const ctx = canvas.getContext("2d");
  const engine = createEngineFromSession(session);
  const board = engine.board();

  const gradient = ctx.createLinearGradient(0, 0, 0, CHESS_CANVAS_HEIGHT_PX);
  gradient.addColorStop(0, "#0f172a");
  gradient.addColorStop(1, "#111827");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, CHESS_CANVAS_WIDTH_PX, CHESS_CANVAS_HEIGHT_PX);

  ctx.fillStyle = CHESS_THEME.boardShadow;
  ctx.fillRect(
    CHESS_MARGIN_X_PX + 6,
    CHESS_MARGIN_Y_PX + 8,
    CHESS_BOARD_SIZE_PX,
    CHESS_BOARD_SIZE_PX,
  );

  ctx.fillStyle = CHESS_THEME.boardBorder;
  ctx.fillRect(
    CHESS_MARGIN_X_PX - 3,
    CHESS_MARGIN_Y_PX - 3,
    CHESS_BOARD_SIZE_PX + 6,
    CHESS_BOARD_SIZE_PX + 6,
  );

  let lastFromCoords: { fileIndex: number; rankIndex: number } | null = null;
  let lastToCoords: { fileIndex: number; rankIndex: number } | null = null;
  if (session.lastMoveFrom) {
    lastFromCoords = squareToCoordinates(session.lastMoveFrom);
  }
  if (session.lastMoveTo) {
    lastToCoords = squareToCoordinates(session.lastMoveTo);
  }

  for (let rankIndex = 0; rankIndex < 8; rankIndex += 1) {
    for (let fileIndex = 0; fileIndex < 8; fileIndex += 1) {
      const x = CHESS_MARGIN_X_PX + fileIndex * CHESS_TILE_SIZE_PX;
      const y = CHESS_MARGIN_Y_PX + rankIndex * CHESS_TILE_SIZE_PX;
      const isLight = (fileIndex + rankIndex) % 2 === 0;

      ctx.fillStyle = isLight ? CHESS_THEME.lightSquare : CHESS_THEME.darkSquare;
      ctx.fillRect(x, y, CHESS_TILE_SIZE_PX, CHESS_TILE_SIZE_PX);

      const isLastFrom =
        lastFromCoords !== null &&
        lastFromCoords.fileIndex === fileIndex &&
        lastFromCoords.rankIndex === rankIndex;
      const isLastTo =
        lastToCoords !== null &&
        lastToCoords.fileIndex === fileIndex &&
        lastToCoords.rankIndex === rankIndex;
      if (isLastFrom || isLastTo) {
        ctx.fillStyle = CHESS_THEME.lastMoveHighlight;
        ctx.fillRect(x, y, CHESS_TILE_SIZE_PX, CHESS_TILE_SIZE_PX);
      }

      const piece = board[rankIndex]?.[fileIndex];
      if (!piece) continue;

      const glyph = CHESS_PIECE_SYMBOLS[piece.color][piece.type];
      const pieceX = x + CHESS_TILE_SIZE_PX / 2;
      const pieceY = y + CHESS_TILE_SIZE_PX / 2 + 2;

      ctx.font = "700 56px 'Segoe UI Symbol', 'Noto Sans Symbols', Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.lineWidth = 3;
      ctx.strokeStyle = piece.color === "w" ? CHESS_THEME.whitePieceOutline : CHESS_THEME.blackPieceOutline;
      ctx.strokeText(glyph, pieceX, pieceY);

      ctx.fillStyle = piece.color === "w" ? CHESS_THEME.whitePiece : CHESS_THEME.blackPiece;
      ctx.fillText(glyph, pieceX, pieceY);
    }
  }

  drawCoordinates(ctx);
  return canvas.toBuffer("image/png");
}

/**
 * @description Creates chess session.
 * @param guildId - Input guild id required to create the required output.
 * @param channelId - Input channel id required to create the required output.
 * @param whiteUserId - Input white user id required to create the required output.
 * @param blackUserId - Input black user id required to create the required output.
 * @returns Returns the computed result for this routine.
 */
export function createChessSession(
  guildId: string,
  channelId: string,
  whiteUserId: string,
  blackUserId: string | null,
): ChessSession {
  purgeExpiredSessions();

  const id = makeSessionId();
  const engine = new Chess();
  const session: ChessSession = {
    id,
    guildId,
    channelId,
    whiteUserId,
    blackUserId,
    fen: engine.fen(),
    status: "active",
    winnerUserId: null,
    resultReason: null,
    moveHistory: [],
    lastMoveSan: null,
    lastMoveFrom: null,
    lastMoveTo: null,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };

  sessions.set(id, session);
  return session;
}

/**
 * @description Retrieves chess session.
 * @param sessionId - Input session id required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getChessSession(sessionId: string): ChessSession | null {
  purgeExpiredSessions();
  return sessions.get(sessionId) ?? null;
}

/**
 * @description Applies chess session message id.
 * @param sessionId - Input session id required to apply the requested change.
 * @param messageId - Input message id required to apply the requested change.
 * @returns Completes after applying side effects for this routine.
 */
export function setChessSessionMessage(sessionId: string, messageId: string): void {
  const session = sessions.get(sessionId);
  if (!session) return;

  session.messageId = messageId;
  session.expiresAt = Date.now() + SESSION_TTL_MS;
}

/**
 * @description Resolves whether chess session has ended.
 * @param session - Input session required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
export function isChessSessionEnded(session: ChessSession): boolean {
  return session.status !== "active";
}

/**
 * @description Applies chess move.
 * @param session - Input session required to apply the requested change.
 * @param userId - Input user id required to apply the requested change.
 * @param moveInput - Input move input required to apply the requested change.
 * @returns Returns the computed result for this routine.
 */
export function applyChessMove(
  session: ChessSession,
  userId: string,
  moveInput: string,
): ChessMoveResult {
  if (session.status !== "active") {
    return { ok: false, error: "This chess game is already finished.", session };
  }

  const engine = createEngineFromSession(session);
  if (engine.turn() === "b" && !session.blackUserId) {
    if (userId === session.whiteUserId) {
      return { ok: false, error: "Waiting for an opponent to join as Black.", session };
    }
    session.blackUserId = userId;
  }

  const turnUserId = getTurnUserId(session, engine);
  if (!turnUserId) {
    return { ok: false, error: "Waiting for an opponent to join.", session };
  }

  if (turnUserId !== userId) {
    return { ok: false, error: "It is not your turn.", session };
  }

  const trimmedMoveInput = moveInput.trim();
  if (!trimmedMoveInput) {
    return { ok: false, error: "Enter a move like e2e4 or Nf3.", session };
  }

  let move: Move | null = null;
  try {
    const parsedUciMove = parseUciMove(trimmedMoveInput);
    move = parsedUciMove
      ? engine.move(parsedUciMove, { strict: true })
      : engine.move(trimmedMoveInput, { strict: false });
  } catch {
    return { ok: false, error: "Invalid chess move. Use SAN (Nf3, O-O) or UCI (e2e4, e7e8q).", session };
  }

  if (!move) {
    return { ok: false, error: "That move could not be applied.", session };
  }

  session.fen = engine.fen();
  session.lastMoveSan = move.san;
  session.lastMoveFrom = move.from;
  session.lastMoveTo = move.to;
  session.moveHistory.push(move.san);

  if (engine.isCheckmate()) {
    session.status = "checkmate";
    session.winnerUserId = userId;
    session.resultReason = `Checkmate. ${userId === session.whiteUserId ? "White" : "Black"} wins.`;
  } else if (engine.isDraw()) {
    session.status = "draw";
    session.winnerUserId = null;
    session.resultReason = getDrawReason(engine);
  }

  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return { ok: true, session };
}

/**
 * @description Applies chess resign.
 * @param session - Input session required to apply the requested change.
 * @param userId - Input user id required to apply the requested change.
 * @returns Returns the computed result for this routine.
 */
export function applyChessResign(session: ChessSession, userId: string): ChessMoveResult {
  if (session.status !== "active") {
    return { ok: false, error: "This chess game is already finished.", session };
  }

  if (!isSessionPlayer(session, userId)) {
    return { ok: false, error: "Only current players can resign this chess game.", session };
  }

  if (userId === session.whiteUserId) {
    session.winnerUserId = session.blackUserId;
    session.resultReason = "White resigned.";
  } else {
    session.winnerUserId = session.whiteUserId;
    session.resultReason = "Black resigned.";
  }

  session.status = "resigned";
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return { ok: true, session };
}

/**
 * @description Verifies whether user can refresh chess session.
 * @param session - Input session required to evaluate current condition.
 * @param userId - Input user id required to evaluate current condition.
 * @returns Returns the computed result for this routine.
 */
export function canRefreshChessSession(session: ChessSession, userId: string): string | null {
  if (isSessionPlayer(session, userId)) return null;

  const engine = createEngineFromSession(session);
  if (engine.turn() === "b" && !session.blackUserId && userId !== session.whiteUserId) {
    return null;
  }

  return "Only chess players in this game can use these controls.";
}

/**
 * @description Builds chess content.
 * @param session - Input session required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildChessContent(session: ChessSession): string {
  const engine = createEngineFromSession(session);
  const whiteLabel = `<@${session.whiteUserId}>`;
  const blackLabel = session.blackUserId ? `<@${session.blackUserId}>` : "Waiting for opponent";

  let statusLine = "";
  if (session.status === "checkmate") {
    statusLine = session.winnerUserId
      ? `Result: Checkmate. Winner: <@${session.winnerUserId}>.`
      : "Result: Checkmate.";
  } else if (session.status === "draw") {
    statusLine = `Result: ${session.resultReason ?? "Draw."}`;
  } else if (session.status === "resigned") {
    statusLine = session.winnerUserId
      ? `Result: ${session.resultReason ?? "Resigned."} Winner: <@${session.winnerUserId}>.`
      : `Result: ${session.resultReason ?? "Resigned."}`;
  } else {
    const turn = engine.turn();
    const turnUserId = turn === "w" ? session.whiteUserId : session.blackUserId;
    if (!turnUserId) {
      statusLine = "Turn: Waiting for Black to join.";
    } else {
      statusLine = `Turn: <@${turnUserId}> (${turn === "w" ? "White" : "Black"})${engine.isCheck() ? " - Check" : ""}`;
    }
  }

  return [
    "# Chess",
    `White: ${whiteLabel}`,
    `Black: ${blackLabel}`,
    `Moves: ${session.moveHistory.length}`,
    `Last move: ${session.lastMoveSan ?? "None"}`,
    statusLine,
    "",
    "Use **Move** and enter SAN (`Nf3`, `O-O`) or UCI (`e2e4`, `e7e8q`).",
  ].join("\n");
}

/**
 * @description Builds chess components.
 * @param session - Input session required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildChessComponents(
  session: ChessSession,
): ActionRowBuilder<ButtonBuilder>[] {
  const ended = isChessSessionEnded(session);
  const moveLabel = session.blackUserId ? "Move" : "Move / Join";

  return [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`chess:move:${session.id}`)
        .setLabel(moveLabel)
        .setStyle(ButtonStyle.Primary)
        .setDisabled(ended),
      new ButtonBuilder()
        .setCustomId(`chess:refresh:${session.id}`)
        .setLabel("Refresh")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`chess:resign:${session.id}`)
        .setLabel("Resign")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(ended),
    ),
  ];
}

/**
 * @description Builds chess board image attachment.
 * @param session - Input session required to build outgoing data.
 * @returns Returns the computed result for this routine.
 */
export function buildChessBoardAttachment(session: ChessSession): AttachmentBuilder {
  const buffer = drawChessBoard(session);
  return new AttachmentBuilder(buffer, {
    name: `chess-board-${session.id}-${session.moveHistory.length}.png`,
  });
}

/**
 * @description Removes chess session.
 * @param sessionId - Input session id required to remove the required data.
 * @returns Completes after applying side effects for this routine.
 */
export function closeChessSession(sessionId: string): void {
  sessions.delete(sessionId);
}
