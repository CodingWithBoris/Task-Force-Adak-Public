/**
 * @file src/utils/hangman.ts
 * @description Provides reusable hangman utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { HANGMAN_WORDS } from "./wordGameWords";

export type HangmanWinner = "player" | "hangman" | null;

export interface HangmanSession {
  id: string;
  guildId: string;
  channelId: string;
  messageId?: string;
  playerUserId: string;
  word: string;
  guessedLetters: string[];
  wrongLetters: string[];
  wrongWords: string[];
  maxWrong: number;
  winner: HangmanWinner;
  expiresAt: number;
}

export interface HangmanActionResult {
  ok: boolean;
  error?: string;
  session: HangmanSession;
}

const SESSION_TTL_MS = 20 * 60 * 1000;
const MAX_WRONG_GUESSES = 6;
const sessions = new Map<string, HangmanSession>();

const HANGMAN_STAGES: string[] = [
  [
    " +---+",
    " |   |",
    "     |",
    "     |",
    "     |",
    "     |",
    "=======",
  ].join("\n"),
  [
    " +---+",
    " |   |",
    " O   |",
    "     |",
    "     |",
    "     |",
    "=======",
  ].join("\n"),
  [
    " +---+",
    " |   |",
    " O   |",
    " |   |",
    "     |",
    "     |",
    "=======",
  ].join("\n"),
  [
    " +---+",
    " |   |",
    " O   |",
    "/|   |",
    "     |",
    "     |",
    "=======",
  ].join("\n"),
  [
    " +---+",
    " |   |",
    " O   |",
    "/|\\  |",
    "     |",
    "     |",
    "=======",
  ].join("\n"),
  [
    " +---+",
    " |   |",
    " O   |",
    "/|\\  |",
    "/    |",
    "     |",
    "=======",
  ].join("\n"),
  [
    " +---+",
    " |   |",
    " O   |",
    "/|\\  |",
    "/ \\  |",
    "     |",
    "=======",
  ].join("\n"),
];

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
 * @description Selects random hangman word for shared utility behavior.
 * @returns Returns the computed result for this routine.
 */
function pickWord(): string {
  if (!HANGMAN_WORDS.length) return "PATROL";
  const index = Math.floor(Math.random() * HANGMAN_WORDS.length);
  return normalizeWord(HANGMAN_WORDS[index] ?? "PATROL") || "PATROL";
}

/**
 * @description Normalizes letter input for shared utility behavior.
 * @param input - Input input required to normalize incoming data.
 * @returns Returns the computed result for this routine.
 */
function normalizeLetter(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z]/g, "");
}

/**
 * @description Normalizes word input for shared utility behavior.
 * @param input - Input input required to normalize incoming data.
 * @returns Returns the computed result for this routine.
 */
function normalizeWord(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * @description Resolves wrong guess count for shared utility behavior.
 * @param session - Input session required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function getWrongGuessCount(session: HangmanSession): number {
  return session.wrongLetters.length + session.wrongWords.length;
}

/**
 * @description Resolves whether the word is fully discovered for shared utility behavior.
 * @param session - Input session required to resolve runtime values.
 * @returns True when the check passes; otherwise false.
 */
function isWordDiscovered(session: HangmanSession): boolean {
  const guessed = new Set(session.guessedLetters);
  return Array.from(new Set(session.word.replace(/\s+/g, "").split(""))).every((char) => guessed.has(char));
}

/**
 * @description Applies win/lose status for shared utility behavior.
 * @param session - Input session required to apply requested change.
 * @returns Completes after applying side effects for this routine.
 */
function refreshWinner(session: HangmanSession): void {
  if (isWordDiscovered(session)) {
    session.winner = "player";
    return;
  }

  if (getWrongGuessCount(session) >= session.maxWrong) {
    session.winner = "hangman";
    return;
  }

  session.winner = null;
}

/**
 * @description Verifies whether the user can play this session for shared utility behavior.
 * @param session - Input session required to verify runtime values.
 * @param userId - Input user id required to verify runtime values.
 * @returns Returns the computed result for this routine.
 */
function assertPlayer(session: HangmanSession, userId: string): string | null {
  if (session.playerUserId !== userId) {
    return "Only the player who started this Hangman game can use these controls.";
  }
  return null;
}

/**
 * @description Creates hangman session for shared utility behavior.
 * @param guildId - Input guild id required to create the required output.
 * @param channelId - Input channel id required to create the required output.
 * @param playerUserId - Input player user id required to create the required output.
 * @returns Returns the computed result for this routine.
 */
export function createHangmanSession(
  guildId: string,
  channelId: string,
  playerUserId: string,
): HangmanSession {
  purgeExpiredSessions();

  const id = makeSessionId();
  const session: HangmanSession = {
    id,
    guildId,
    channelId,
    playerUserId,
    word: pickWord(),
    guessedLetters: [],
    wrongLetters: [],
    wrongWords: [],
    maxWrong: MAX_WRONG_GUESSES,
    winner: null,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };

  sessions.set(id, session);
  return session;
}

/**
 * @description Retrieves hangman session for shared utility behavior.
 * @param sessionId - Input session id required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getHangmanSession(sessionId: string): HangmanSession | null {
  purgeExpiredSessions();
  return sessions.get(sessionId) ?? null;
}

/**
 * @description Applies hangman session message id for shared utility behavior.
 * @param sessionId - Input session id required to apply requested change.
 * @param messageId - Input message id required to apply requested change.
 * @returns Completes after applying side effects for this routine.
 */
export function setHangmanSessionMessage(sessionId: string, messageId: string): void {
  const session = sessions.get(sessionId);
  if (!session) return;
  session.messageId = messageId;
  session.expiresAt = Date.now() + SESSION_TTL_MS;
}

/**
 * @description Applies hangman letter guess for shared utility behavior.
 * @param session - Input session required to apply requested change.
 * @param userId - Input user id required to apply requested change.
 * @param letterInput - Input letter input required to apply requested change.
 * @returns Returns the computed result for this routine.
 */
export function applyHangmanLetterGuess(
  session: HangmanSession,
  userId: string,
  letterInput: string,
): HangmanActionResult {
  const permissionError = assertPlayer(session, userId);
  if (permissionError) {
    return { ok: false, error: permissionError, session };
  }

  if (session.winner) {
    return { ok: false, error: "This Hangman game is already finished.", session };
  }

  const letter = normalizeLetter(letterInput);
  if (letter.length !== 1) {
    return { ok: false, error: "Enter exactly one letter (A-Z).", session };
  }

  if (session.guessedLetters.includes(letter)) {
    return { ok: false, error: `You already guessed **${letter}**.`, session };
  }

  session.guessedLetters.push(letter);
  if (!session.word.includes(letter)) {
    session.wrongLetters.push(letter);
  }

  refreshWinner(session);
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return { ok: true, session };
}

/**
 * @description Applies hangman word guess for shared utility behavior.
 * @param session - Input session required to apply requested change.
 * @param userId - Input user id required to apply requested change.
 * @param wordInput - Input word input required to apply requested change.
 * @returns Returns the computed result for this routine.
 */
export function applyHangmanWordGuess(
  session: HangmanSession,
  userId: string,
  wordInput: string,
): HangmanActionResult {
  const permissionError = assertPlayer(session, userId);
  if (permissionError) {
    return { ok: false, error: permissionError, session };
  }

  if (session.winner) {
    return { ok: false, error: "This Hangman game is already finished.", session };
  }

  const guess = normalizeWord(wordInput);
  if (!guess) {
    return { ok: false, error: "Enter a word guess using letters A-Z and spaces.", session };
  }

  if (session.wrongWords.includes(guess)) {
    return { ok: false, error: `You already guessed **${guess}**.`, session };
  }

  if (guess === session.word) {
    session.guessedLetters = Array.from(new Set(session.word.replace(/\s+/g, "").split("")));
    session.winner = "player";
  } else {
    session.wrongWords.push(guess);
    refreshWinner(session);
  }

  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return { ok: true, session };
}

/**
 * @description Restarts hangman session for shared utility behavior.
 * @param session - Input session required to apply requested change.
 * @param userId - Input user id required to apply requested change.
 * @returns Returns the computed result for this routine.
 */
export function restartHangmanSession(
  session: HangmanSession,
  userId: string,
): HangmanActionResult {
  const permissionError = assertPlayer(session, userId);
  if (permissionError) {
    return { ok: false, error: permissionError, session };
  }

  session.word = pickWord();
  session.guessedLetters = [];
  session.wrongLetters = [];
  session.wrongWords = [];
  session.winner = null;
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return { ok: true, session };
}

/**
 * @description Verifies whether the user can end the hangman session for shared utility behavior.
 * @param session - Input session required to verify runtime values.
 * @param userId - Input user id required to verify runtime values.
 * @returns Returns the computed result for this routine.
 */
export function canEndHangmanSession(session: HangmanSession, userId: string): string | null {
  return assertPlayer(session, userId);
}

/**
 * @description Resolves word mask for shared utility behavior.
 * @param session - Input session required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function buildWordMask(session: HangmanSession): string {
  const guessed = new Set(session.guessedLetters);
  return session.word
    .split(" ")
    .map((word) =>
      word
        .split("")
        .map((char) => (guessed.has(char) || session.winner === "hangman" ? char : "\\_"))
        .join(" "),
    )
    .join("   ");
}

/**
 * @description Builds hangman content for shared utility behavior.
 * @param session - Input session required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildHangmanContent(session: HangmanSession): string {
  const wrongCount = getWrongGuessCount(session);
  const stage = HANGMAN_STAGES[Math.min(wrongCount, HANGMAN_STAGES.length - 1)] ?? HANGMAN_STAGES[0] ?? "";
  const livesLeft = Math.max(0, session.maxWrong - wrongCount);
  const wrongLettersText = session.wrongLetters.length ? session.wrongLetters.join(", ") : "None";
  const wrongWordsText = session.wrongWords.length ? session.wrongWords.join(", ") : "None";
  const guessedLettersText = session.guessedLetters.length ? session.guessedLetters.join(", ") : "None";

  let status = "Status: Guess a letter or guess the full word.";
  if (session.winner === "player") {
    status = `Result: You won. The word was **${session.word}**.`;
  } else if (session.winner === "hangman") {
    status = `Result: You lost. The word was **${session.word}**.`;
  }

  return [
    "# Hangman",
    `Player: <@${session.playerUserId}>`,
    `Lives: ${livesLeft}/${session.maxWrong}`,
    `Word: ${buildWordMask(session)}`,
    `Guessed Letters: ${guessedLettersText}`,
    `Wrong Letters: ${wrongLettersText}`,
    `Wrong Words: ${wrongWordsText}`,
    status,
    "",
    "```",
    stage,
    "```",
  ].join("\n");
}

/**
 * @description Builds hangman components for shared utility behavior.
 * @param session - Input session required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildHangmanComponents(session: HangmanSession): ActionRowBuilder<ButtonBuilder>[] {
  const ended = Boolean(session.winner);
  return [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`hangman:guess_letter:${session.id}`)
        .setLabel("Guess Letter")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(ended),
      new ButtonBuilder()
        .setCustomId(`hangman:guess_word:${session.id}`)
        .setLabel("Guess Word")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(ended),
      new ButtonBuilder()
        .setCustomId(`hangman:new:${session.id}`)
        .setLabel("New Word")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`hangman:end:${session.id}`)
        .setLabel("End Game")
        .setStyle(ButtonStyle.Danger),
    ),
  ];
}

/**
 * @description Removes hangman session for shared utility behavior.
 * @param sessionId - Input session id required to remove the required data.
 * @returns Completes after applying side effects for this routine.
 */
export function closeHangmanSession(sessionId: string): void {
  sessions.delete(sessionId);
}
