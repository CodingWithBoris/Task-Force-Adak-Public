/**
 * @file src/utils/trivia.ts
 * @description Provides reusable trivia utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { TRIVIA_QUESTIONS, TriviaQuestion } from "./triviaQuestions";

export interface TriviaSession {
  id: string;
  guildId: string;
  channelId: string;
  messageId?: string;
  playerUserId: string;
  score: number;
  questionsAnswered: number;
  maxQuestions: number;
  askedQuestionIds: string[];
  currentQuestion: TriviaQuestion | null;
  questionAnswered: boolean;
  selectedAnswerIndex: number | null;
  finished: boolean;
  expiresAt: number;
}

export interface TriviaActionResult {
  ok: boolean;
  error?: string;
  session: TriviaSession;
}

const SESSION_TTL_MS = 20 * 60 * 1000;
const DEFAULT_MAX_QUESTIONS = 10;
const sessions = new Map<string, TriviaSession>();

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
 * @description Resolves next trivia question for shared utility behavior.
 * @param askedQuestionIds - Input asked question ids required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function pickQuestion(askedQuestionIds: string[]): TriviaQuestion | null {
  const askedSet = new Set(askedQuestionIds);
  const available = TRIVIA_QUESTIONS.filter((question) => !askedSet.has(question.id));
  if (!available.length) return null;
  const index = Math.floor(Math.random() * available.length);
  return available[index] ?? null;
}

/**
 * @description Shuffles trivia choices while preserving the correct answer mapping.
 * @param question - Input question required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function shuffleQuestionChoices(question: TriviaQuestion): TriviaQuestion {
  const entries = question.choices.map((choice, index) => ({
    choice,
    isCorrect: index === question.answerIndex,
  }));

  for (let index = entries.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const temp = entries[index];
    entries[index] = entries[swapIndex] ?? entries[index];
    entries[swapIndex] = temp;
  }

  const answerIndex = entries.findIndex((entry) => entry.isCorrect);
  const choices = [
    entries[0]?.choice ?? question.choices[0],
    entries[1]?.choice ?? question.choices[1],
    entries[2]?.choice ?? question.choices[2],
    entries[3]?.choice ?? question.choices[3],
  ] as [string, string, string, string];

  return {
    ...question,
    choices,
    answerIndex: answerIndex >= 0 ? answerIndex : question.answerIndex,
  };
}

/**
 * @description Verifies whether the user can play this session for shared utility behavior.
 * @param session - Input session required to verify runtime values.
 * @param userId - Input user id required to verify runtime values.
 * @returns Returns the computed result for this routine.
 */
function assertPlayer(session: TriviaSession, userId: string): string | null {
  if (session.playerUserId !== userId) {
    return "Only the player who started this Trivia game can use these controls.";
  }
  return null;
}

/**
 * @description Applies next question for shared utility behavior.
 * @param session - Input session required to apply requested change.
 * @returns Completes after applying side effects for this routine.
 */
function setNextQuestion(session: TriviaSession): void {
  const question = pickQuestion(session.askedQuestionIds);
  if (!question) {
    session.currentQuestion = null;
    session.questionAnswered = true;
    session.selectedAnswerIndex = null;
    session.finished = true;
    return;
  }

  session.currentQuestion = shuffleQuestionChoices(question);
  session.askedQuestionIds.push(question.id);
  session.questionAnswered = false;
  session.selectedAnswerIndex = null;
}

/**
 * @description Creates trivia session for shared utility behavior.
 * @param guildId - Input guild id required to create the required output.
 * @param channelId - Input channel id required to create the required output.
 * @param playerUserId - Input player user id required to create the required output.
 * @returns Returns the computed result for this routine.
 */
export function createTriviaSession(
  guildId: string,
  channelId: string,
  playerUserId: string,
): TriviaSession {
  purgeExpiredSessions();

  const id = makeSessionId();
  const maxQuestions = Math.min(DEFAULT_MAX_QUESTIONS, TRIVIA_QUESTIONS.length || DEFAULT_MAX_QUESTIONS);
  const session: TriviaSession = {
    id,
    guildId,
    channelId,
    playerUserId,
    score: 0,
    questionsAnswered: 0,
    maxQuestions,
    askedQuestionIds: [],
    currentQuestion: null,
    questionAnswered: false,
    selectedAnswerIndex: null,
    finished: false,
    expiresAt: Date.now() + SESSION_TTL_MS,
  };

  setNextQuestion(session);
  sessions.set(id, session);
  return session;
}

/**
 * @description Retrieves trivia session for shared utility behavior.
 * @param sessionId - Input session id required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getTriviaSession(sessionId: string): TriviaSession | null {
  purgeExpiredSessions();
  return sessions.get(sessionId) ?? null;
}

/**
 * @description Applies trivia session message id for shared utility behavior.
 * @param sessionId - Input session id required to apply requested change.
 * @param messageId - Input message id required to apply requested change.
 * @returns Completes after applying side effects for this routine.
 */
export function setTriviaSessionMessage(sessionId: string, messageId: string): void {
  const session = sessions.get(sessionId);
  if (!session) return;
  session.messageId = messageId;
  session.expiresAt = Date.now() + SESSION_TTL_MS;
}

/**
 * @description Applies trivia answer for shared utility behavior.
 * @param session - Input session required to apply requested change.
 * @param userId - Input user id required to apply requested change.
 * @param answerIndex - Input answer index required to apply requested change.
 * @returns Returns the computed result for this routine.
 */
export function applyTriviaAnswer(
  session: TriviaSession,
  userId: string,
  answerIndex: number,
): TriviaActionResult {
  const permissionError = assertPlayer(session, userId);
  if (permissionError) {
    return { ok: false, error: permissionError, session };
  }

  if (session.finished) {
    return { ok: false, error: "This Trivia game is already finished.", session };
  }

  if (!session.currentQuestion) {
    return { ok: false, error: "No active question is available.", session };
  }

  if (session.questionAnswered) {
    return { ok: false, error: "You already answered this question. Click Next Question.", session };
  }

  if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 3) {
    return { ok: false, error: "That answer option is invalid.", session };
  }

  session.questionAnswered = true;
  session.selectedAnswerIndex = answerIndex;
  session.questionsAnswered += 1;
  if (answerIndex === session.currentQuestion.answerIndex) {
    session.score += 1;
  }

  if (session.questionsAnswered >= session.maxQuestions) {
    session.finished = true;
  }

  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return { ok: true, session };
}

/**
 * @description Advances trivia question for shared utility behavior.
 * @param session - Input session required to apply requested change.
 * @param userId - Input user id required to apply requested change.
 * @returns Returns the computed result for this routine.
 */
export function advanceTriviaQuestion(session: TriviaSession, userId: string): TriviaActionResult {
  const permissionError = assertPlayer(session, userId);
  if (permissionError) {
    return { ok: false, error: permissionError, session };
  }

  if (session.finished) {
    return { ok: false, error: "This Trivia game is already finished. Start a new game to play again.", session };
  }

  if (!session.questionAnswered) {
    return { ok: false, error: "Answer the current question before moving to the next one.", session };
  }

  setNextQuestion(session);
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return { ok: true, session };
}

/**
 * @description Restarts trivia session for shared utility behavior.
 * @param session - Input session required to apply requested change.
 * @param userId - Input user id required to apply requested change.
 * @returns Returns the computed result for this routine.
 */
export function restartTriviaSession(session: TriviaSession, userId: string): TriviaActionResult {
  const permissionError = assertPlayer(session, userId);
  if (permissionError) {
    return { ok: false, error: permissionError, session };
  }

  session.score = 0;
  session.questionsAnswered = 0;
  session.askedQuestionIds = [];
  session.currentQuestion = null;
  session.questionAnswered = false;
  session.selectedAnswerIndex = null;
  session.finished = false;
  session.maxQuestions = Math.min(DEFAULT_MAX_QUESTIONS, TRIVIA_QUESTIONS.length || DEFAULT_MAX_QUESTIONS);

  setNextQuestion(session);
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return { ok: true, session };
}

/**
 * @description Verifies whether the user can end the trivia session for shared utility behavior.
 * @param session - Input session required to verify runtime values.
 * @param userId - Input user id required to verify runtime values.
 * @returns Returns the computed result for this routine.
 */
export function canEndTriviaSession(session: TriviaSession, userId: string): string | null {
  return assertPlayer(session, userId);
}

/**
 * @description Resolves answer label for shared utility behavior.
 * @param index - Input index required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function getAnswerLabel(index: number): string {
  return String.fromCharCode(65 + index);
}

/**
 * @description Builds trivia content for shared utility behavior.
 * @param session - Input session required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildTriviaContent(session: TriviaSession): string {
  const currentNumber = Math.min(
    session.finished ? session.questionsAnswered : session.questionAnswered ? session.questionsAnswered : session.questionsAnswered + 1,
    session.maxQuestions,
  );
  const lines: string[] = [
    "# Trivia",
    `Player: <@${session.playerUserId}>`,
    `Score: ${session.score}/${session.questionsAnswered}`,
    `Question: ${currentNumber}/${session.maxQuestions}`,
  ];

  if (!session.currentQuestion) {
    lines.push("Status: No question is currently available.");
    return lines.join("\n");
  }

  if (session.finished) {
    lines.push(`Result: Game finished. Final score: **${session.score}/${session.questionsAnswered}**.`);
  } else if (!session.questionAnswered) {
    lines.push("Status: Choose an answer.");
  } else if (session.selectedAnswerIndex === session.currentQuestion.answerIndex) {
    lines.push("Status: Correct.");
  } else {
    const correctLabel = getAnswerLabel(session.currentQuestion.answerIndex);
    const correctChoice = session.currentQuestion.choices[session.currentQuestion.answerIndex] ?? "Unknown";
    lines.push(`Status: Incorrect. Correct answer: **${correctLabel}) ${correctChoice}**.`);
  }

  lines.push("", `**${session.currentQuestion.prompt}**`, "");
  session.currentQuestion.choices.forEach((choice, index) => {
    lines.push(`${getAnswerLabel(index)}) ${choice}`);
  });

  return lines.join("\n");
}

/**
 * @description Builds trivia components for shared utility behavior.
 * @param session - Input session required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildTriviaComponents(session: TriviaSession): ActionRowBuilder<ButtonBuilder>[] {
  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  if (session.currentQuestion) {
    const answerRow = new ActionRowBuilder<ButtonBuilder>();
    for (let index = 0; index < session.currentQuestion.choices.length; index += 1) {
      const button = new ButtonBuilder()
        .setCustomId(`trivia:answer:${session.id}:${index}`)
        .setLabel(getAnswerLabel(index))
        .setDisabled(session.questionAnswered || session.finished);

      if (session.questionAnswered) {
        if (index === session.currentQuestion.answerIndex) {
          button.setStyle(ButtonStyle.Success);
        } else if (session.selectedAnswerIndex === index) {
          button.setStyle(ButtonStyle.Danger);
        } else {
          button.setStyle(ButtonStyle.Secondary);
        }
      } else {
        button.setStyle(ButtonStyle.Primary);
      }

      answerRow.addComponents(button);
    }
    rows.push(answerRow);
  }

  const controlRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`trivia:next:${session.id}`)
      .setLabel("Next Question")
      .setStyle(ButtonStyle.Primary)
      .setDisabled(session.finished || !session.questionAnswered),
    new ButtonBuilder()
      .setCustomId(`trivia:new:${session.id}`)
      .setLabel("New Game")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`trivia:end:${session.id}`)
      .setLabel("End Game")
      .setStyle(ButtonStyle.Danger),
  );

  rows.push(controlRow);
  return rows;
}

/**
 * @description Removes trivia session for shared utility behavior.
 * @param sessionId - Input session id required to remove the required data.
 * @returns Completes after applying side effects for this routine.
 */
export function closeTriviaSession(sessionId: string): void {
  sessions.delete(sessionId);
}
