/**
 * @file src/utils/wordle.ts
 * @description Provides reusable wordle utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { createCanvas } from "@napi-rs/canvas";
import { ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { WORDLE_WORDS } from "./wordGameWords";

export type WordleWinner = "player" | "wordle" | null;
type WordleFeedbackState = "correct" | "present" | "absent";

export interface WordleGuessRow {
  guess: string;
  feedback: string;
}

export interface WordleSession {
  id: string;
  guildId: string;
  channelId: string;
  messageId?: string;
  playerUserId: string;
  word: string;
  guesses: WordleGuessRow[];
  maxAttempts: number;
  winner: WordleWinner;
  expiresAt: number;
}

export interface WordleActionResult {
  ok: boolean;
  error?: string;
  session: WordleSession;
}

type WordlePalette = {
  correct: string;
  present: string;
  absent: string;
};

const SESSION_TTL_MS = 20 * 60 * 1000;
const DEFAULT_MAX_ATTEMPTS = 6;
const WORD_LENGTH = 5;
const WORDLE_TILE_SIZE_PX = 86;
const WORDLE_TILE_GAP_PX = 10;
const WORDLE_BOARD_PADDING_PX = 24;
const WORDLE_LEGEND_HEIGHT_PX = 74;
const WORDLE_LEGEND_ITEM_GAP_PX = 150;
const WORDLE_COLOR_BACKGROUND_TOP = "#0f172a";
const WORDLE_COLOR_BACKGROUND_BOTTOM = "#111827";
const WORDLE_COLOR_TILE_EMPTY = "#1f2937";
const WORDLE_COLOR_TILE_EMPTY_BORDER = "#334155";
const WORDLE_COLOR_TILE_TEXT = "#f8fafc";
const WORDLE_DEFAULT_PALETTE: WordlePalette = {
  correct: "#6aaa64",
  present: "#c9b458",
  absent: "#3a3a3c",
};
const WORDLE_COLORBLIND_PALETTE: WordlePalette = {
  correct: "#3b82f6",
  present: "#f97316",
  absent: "#3a3a3c",
};
const sessions = new Map<string, WordleSession>();
const allowedWords = new Set(WORDLE_WORDS.map((word) => word.toUpperCase()));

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
 * @description Builds session id for shared utility behavior.
 * @returns Returns the computed result for this routine.
 */
function makeSessionId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * @description Selects random wordle word for shared utility behavior.
 * @returns Returns the computed result for this routine.
 */
function pickWord(): string {
  if (!WORDLE_WORDS.length) return "ALERT";
  const index = Math.floor(Math.random() * WORDLE_WORDS.length);
  return (WORDLE_WORDS[index] ?? "ALERT").toUpperCase();
}

/**
 * @description Normalizes word input for shared utility behavior.
 * @param input - Input input required to normalize incoming data.
 * @returns Returns the computed result for this routine.
 */
function normalizeWord(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z]/g, "");
}

/**
 * @description Verifies whether the user can play this session for shared utility behavior.
 * @param session - Input session required to verify runtime values.
 * @param userId - Input user id required to verify runtime values.
 * @returns Returns the computed result for this routine.
 */
function assertPlayer(session: WordleSession, userId: string): string | null {
  if (session.playerUserId !== userId) {
    return "Only the player who started this Wordle game can use these controls.";
  }
  return null;
}

/**
 * @description Builds feedback symbols for shared utility behavior.
 * @param targetWord - Input target word required to resolve runtime values.
 * @param guessWord - Input guess word required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function buildFeedback(targetWord: string, guessWord: string): string {
  const result: WordleFeedbackState[] = Array<WordleFeedbackState>(WORD_LENGTH).fill("absent");
  const remaining = new Map<string, number>();

  for (let index = 0; index < WORD_LENGTH; index += 1) {
    const targetChar = targetWord[index] ?? "";
    const guessChar = guessWord[index] ?? "";
    if (guessChar === targetChar) {
      result[index] = "correct";
    } else {
      remaining.set(targetChar, (remaining.get(targetChar) ?? 0) + 1);
    }
  }

  for (let index = 0; index < WORD_LENGTH; index += 1) {
    if (result[index] === "correct") continue;
    const guessChar = guessWord[index] ?? "";
    const count = remaining.get(guessChar) ?? 0;
    if (count > 0) {
      result[index] = "present";
      remaining.set(guessChar, count - 1);
    }
  }

  return result
    .map((state) => {
      if (state === "correct") return "\u{1F7E9}";
      if (state === "present") return "\u{1F7E8}";
      return "\u{2B1B}";
    })
    .join("");
}

/**
 * @description Creates wordle session for shared utility behavior.
 * @param guildId - Input guild id required to create the required output.
 * @param channelId - Input channel id required to create the required output.
 * @param playerUserId - Input player user id required to create the required output.
 * @returns Returns the computed result for this routine.
 */
export function createWordleSession(
  guildId: string,
  channelId: string,
  playerUserId: string,
): WordleSession {
  purgeExpiredSessions();

  const id = makeSessionId();
  const session: WordleSession = {
    id,
    guildId,
    channelId,
    playerUserId,
    word: pickWord(),
    guesses: [],
    maxAttempts: DEFAULT_MAX_ATTEMPTS,
    winner: null,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };

  sessions.set(id, session);
  return session;
}

/**
 * @description Retrieves wordle session for shared utility behavior.
 * @param sessionId - Input session id required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getWordleSession(sessionId: string): WordleSession | null {
  purgeExpiredSessions();
  return sessions.get(sessionId) ?? null;
}

/**
 * @description Applies wordle session message id for shared utility behavior.
 * @param sessionId - Input session id required to apply requested change.
 * @param messageId - Input message id required to apply requested change.
 * @returns Completes after applying side effects for this routine.
 */
export function setWordleSessionMessage(sessionId: string, messageId: string): void {
  const session = sessions.get(sessionId);
  if (!session) return;
  session.messageId = messageId;
  session.expiresAt = Date.now() + SESSION_TTL_MS;
}

/**
 * @description Applies wordle guess for shared utility behavior.
 * @param session - Input session required to apply requested change.
 * @param userId - Input user id required to apply requested change.
 * @param wordInput - Input word input required to apply requested change.
 * @returns Returns the computed result for this routine.
 */
export function applyWordleGuess(
  session: WordleSession,
  userId: string,
  wordInput: string,
): WordleActionResult {
  const permissionError = assertPlayer(session, userId);
  if (permissionError) {
    return { ok: false, error: permissionError, session };
  }

  if (session.winner) {
    return { ok: false, error: "This Wordle game is already finished.", session };
  }

  const guess = normalizeWord(wordInput);
  if (guess.length !== WORD_LENGTH) {
    return { ok: false, error: `Enter a ${WORD_LENGTH}-letter word.`, session };
  }

  if (!allowedWords.has(guess)) {
    return { ok: false, error: "That word is not in the current Wordle word list.", session };
  }

  const feedback = buildFeedback(session.word, guess);
  session.guesses.push({ guess, feedback });

  if (guess === session.word) {
    session.winner = "player";
  } else if (session.guesses.length >= session.maxAttempts) {
    session.winner = "wordle";
  }

  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return { ok: true, session };
}

/**
 * @description Restarts wordle session for shared utility behavior.
 * @param session - Input session required to apply requested change.
 * @param userId - Input user id required to apply requested change.
 * @returns Returns the computed result for this routine.
 */
export function restartWordleSession(session: WordleSession, userId: string): WordleActionResult {
  const permissionError = assertPlayer(session, userId);
  if (permissionError) {
    return { ok: false, error: permissionError, session };
  }

  session.word = pickWord();
  session.guesses = [];
  session.winner = null;
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return { ok: true, session };
}

/**
 * @description Verifies whether the user can end the wordle session for shared utility behavior.
 * @param session - Input session required to verify runtime values.
 * @param userId - Input user id required to verify runtime values.
 * @returns Returns the computed result for this routine.
 */
export function canEndWordleSession(session: WordleSession, userId: string): string | null {
  return assertPlayer(session, userId);
}

/**
 * @description Builds wordle content for shared utility behavior.
 * @param session - Input session required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildWordleContent(session: WordleSession): string {
  let status = "Status: Submit a 5-letter guess.";
  if (session.winner === "player") {
    status = `Result: Solved in ${session.guesses.length}/${session.maxAttempts}. Word: **${session.word}**.`;
  } else if (session.winner === "wordle") {
    status = `Result: Out of attempts. Word: **${session.word}**.`;
  }

  return [
    "# Wordle",
    `Player: <@${session.playerUserId}>`,
    `Attempts: ${session.guesses.length}/${session.maxAttempts}`,
    status,
  ].join("\n");
}

/**
 * @description Builds wordle components for shared utility behavior.
 * @param session - Input session required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildWordleComponents(session: WordleSession): ActionRowBuilder<ButtonBuilder>[] {
  const ended = Boolean(session.winner);
  return [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`wordle:guess:${session.id}`)
        .setLabel("Guess Word")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(ended),
      new ButtonBuilder()
        .setCustomId(`wordle:new:${session.id}`)
        .setLabel("New Word")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`wordle:end:${session.id}`)
        .setLabel("End Game")
        .setStyle(ButtonStyle.Danger),
    ),
  ];
}

/**
 * @description Resolves feedback symbol for shared utility behavior.
 * @param feedback - Input feedback required to resolve runtime values.
 * @param index - Input index required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function getFeedbackSymbol(feedback: string, index: number): string {
  const symbols = Array.from(feedback).filter((symbol) => symbol !== "\uFE0F");
  return symbols[index] ?? "";
}

/**
 * @description Resolves wordle color palette for shared utility behavior.
 * @param colorBlindMode - Input color blind mode required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function getWordlePalette(colorBlindMode: boolean): WordlePalette {
  return colorBlindMode ? WORDLE_COLORBLIND_PALETTE : WORDLE_DEFAULT_PALETTE;
}

/**
 * @description Resolves feedback tile color for shared utility behavior.
 * @param symbol - Input symbol required to resolve runtime values.
 * @param palette - Input palette required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function getFeedbackColor(symbol: string, palette: WordlePalette): string {
  if (symbol === "\u{1F7E9}") return palette.correct;
  if (symbol === "\u{1F7E8}") return palette.present;
  return palette.absent;
}

/**
 * @description Builds wordle board attachment for shared utility behavior.
 * @param session - Input session required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildWordleBoardAttachment(
  session: WordleSession,
  colorBlindMode = false,
): AttachmentBuilder {
  const rows = Math.max(1, session.maxAttempts);
  const boardWidth = WORD_LENGTH * WORDLE_TILE_SIZE_PX + (WORD_LENGTH - 1) * WORDLE_TILE_GAP_PX;
  const boardHeight = rows * WORDLE_TILE_SIZE_PX + (rows - 1) * WORDLE_TILE_GAP_PX;
  const canvasWidth = boardWidth + WORDLE_BOARD_PADDING_PX * 2;
  const canvasHeight = boardHeight + WORDLE_BOARD_PADDING_PX * 2 + WORDLE_LEGEND_HEIGHT_PX;
  const palette = getWordlePalette(colorBlindMode);

  const canvas = createCanvas(canvasWidth, canvasHeight);
  const ctx = canvas.getContext("2d");

  const gradient = ctx.createLinearGradient(0, 0, 0, canvasHeight);
  gradient.addColorStop(0, WORDLE_COLOR_BACKGROUND_TOP);
  gradient.addColorStop(1, WORDLE_COLOR_BACKGROUND_BOTTOM);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  for (let rowIndex = 0; rowIndex < rows; rowIndex += 1) {
    const guessRow = session.guesses[rowIndex];
    const guessLetters = guessRow ? Array.from(guessRow.guess) : [];

    for (let columnIndex = 0; columnIndex < WORD_LENGTH; columnIndex += 1) {
      const tileX = WORDLE_BOARD_PADDING_PX + columnIndex * (WORDLE_TILE_SIZE_PX + WORDLE_TILE_GAP_PX);
      const tileY = WORDLE_BOARD_PADDING_PX + rowIndex * (WORDLE_TILE_SIZE_PX + WORDLE_TILE_GAP_PX);
      const feedbackSymbol = guessRow ? getFeedbackSymbol(guessRow.feedback, columnIndex) : "";
      const tileColor = guessRow ? getFeedbackColor(feedbackSymbol, palette) : WORDLE_COLOR_TILE_EMPTY;

      ctx.fillStyle = tileColor;
      ctx.fillRect(tileX, tileY, WORDLE_TILE_SIZE_PX, WORDLE_TILE_SIZE_PX);
      ctx.strokeStyle = guessRow ? WORDLE_COLOR_BACKGROUND_TOP : WORDLE_COLOR_TILE_EMPTY_BORDER;
      ctx.lineWidth = 3;
      ctx.strokeRect(tileX, tileY, WORDLE_TILE_SIZE_PX, WORDLE_TILE_SIZE_PX);

      const letter = guessLetters[columnIndex] ?? "";
      if (!letter) continue;

      ctx.fillStyle = WORDLE_COLOR_TILE_TEXT;
      ctx.font = `700 ${Math.floor(WORDLE_TILE_SIZE_PX * 0.44)}px Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(letter, tileX + WORDLE_TILE_SIZE_PX / 2, tileY + WORDLE_TILE_SIZE_PX / 2 + 1);
    }
  }

  const legendY = WORDLE_BOARD_PADDING_PX + boardHeight + 26;
  const legendItems: Array<{ color: string; label: string }> = [
    { color: palette.correct, label: "Correct" },
    { color: palette.present, label: "Wrong spot" },
    { color: palette.absent, label: "Not in word" },
  ];

  ctx.font = "600 20px Arial";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = WORDLE_COLOR_TILE_TEXT;

  for (let index = 0; index < legendItems.length; index += 1) {
    const item = legendItems[index];
    const itemX = WORDLE_BOARD_PADDING_PX + index * WORDLE_LEGEND_ITEM_GAP_PX;
    ctx.fillStyle = item.color;
    ctx.fillRect(itemX, legendY - 12, 24, 24);

    ctx.fillStyle = WORDLE_COLOR_TILE_TEXT;
    ctx.fillText(item.label, itemX + 34, legendY + 1);
  }

  const buffer = canvas.toBuffer("image/png");
  return new AttachmentBuilder(buffer, { name: `wordle-board-${session.id}-${session.guesses.length}.png` });
}

/**
 * @description Removes wordle session for shared utility behavior.
 * @param sessionId - Input session id required to remove the required data.
 * @returns Completes after applying side effects for this routine.
 */
export function closeWordleSession(sessionId: string): void {
  sessions.delete(sessionId);
}
