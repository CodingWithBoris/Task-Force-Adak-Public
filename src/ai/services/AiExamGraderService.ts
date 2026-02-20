/**
 * @file src/ai/services/AiExamGraderService.ts
 * @description Implements ai exam grader service AI service logic, coordinating retrieval, generation, scoring, and guardrails used by TF-A assistant features.
 */
import "dotenv/config";
import OpenAI from "openai";
import logger from "../../utils/logger";
import AiSearchService from "./AiSearchService";
import { examGradeLimiter } from "../../utils/RateLimiter";
import MetricsService from "../../utils/MetricsService";

export type ExamGradeResult = {
  score: number;
  notes: string;
};

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
  logger.warn("[AI] OPENAI_API_KEY is missing. Set it in .env");
}

const openai = new OpenAI({
  apiKey: apiKey ?? "",
});

/**
 * @description Handles json for service orchestration.
 * @param content - Input content required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function extractJson(content: string): Record<string, any> | null {
  try {
    return JSON.parse(content);
  } catch {
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

/**
 * @description Formats notes for service orchestration.
 * @param notes - Input notes required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatNotes(notes: string): string {
  const trimmed = notes.trim();
  if (!trimmed) return "";
  const parts = trimmed
    .split(/(?=Q\d+\s*:)/g)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length <= 1) return trimmed;

  const formatted = parts.map((part) => {
    const match = part.match(/^(Q\d+)\s*:\s*(.*)$/);
    if (!match) return part;
    return `**${match[1]}:** ${match[2]}`.trim();
  });

  return formatted.join("\n");
}

export default class AiExamGraderService {
    /**
 * @description Handles logic for service orchestration.
 * @param formName - Input form name required to run this routine.
 * @param maxScore - Input max score required to run this routine.
 * @param fullResponseText - Input full response text required to run this routine.
 * @param questionCount - Input question count required to run this routine.
 * @param options - Input options required to run this routine.
 * @returns Resolves when the routine has finished.
 */
static async grade(
    formName: string,
    maxScore: number,
    fullResponseText: string,
    questionCount?: number,
    options?: { userId?: string; guildId?: string; examType?: string },
  ): Promise<ExamGradeResult> {
    const startTime = Date.now();
    let tokens = 0;
    let success = false;
    let finalScore = 0;
    try {
      const rateLimitUserId =
        options?.userId && options.userId.startsWith("system:")
          ? undefined
          : options?.userId;
      if (rateLimitUserId) {
        const allowed = await examGradeLimiter.checkLimit(rateLimitUserId, "exam_grade");
        if (!allowed) {
          const waitTime = Math.ceil(
            examGradeLimiter.getRemainingTime(rateLimitUserId, "exam_grade") / 1000,
          );
          return {
            score: 0,
            notes: `Rate limit exceeded. Please wait ${waitTime} seconds before retrying.`,
          };
        }
      }

      const docs = await AiSearchService.vectorSearch(fullResponseText);
      const context = docs.length
        ? docs
            .map((d: any) => `**${d.title}**\n${d.content}`)
            .join("\n\n")
        : "";

      const perQuestion =
        questionCount && questionCount > 0
          ? Math.round((maxScore / questionCount) * 100) / 100
          : null;

      const system = [
        "You are grading free-response answers for a MilSim knowledge exam.",
        "Use the provided context as the primary reference.",
        "Only grade the free-response questions. Ignore any other sections.",
        "Score strictly from 0 to the max score.",
        perQuestion
          ? `There are ${questionCount} free-response questions worth ~${perQuestion} points each.`
          : "Assume equal weight per free-response question.",
        "Use this rubric: 0 = missing/blank, 1 = very incomplete, 2 = partial, 3 = mostly correct but missing key parts, 4 = complete and correct.",
        "Return ONLY valid JSON with keys: score (number), notes (string).",
        "Notes should be concise, focus on what was missing/incorrect, and be formatted one line per question.",
        "Use the exact format: **Q31:** note, **Q32:** note, etc, each on its own line.",
      ].join("\n");

      const user = [
        `Exam: ${formName}`,
        `Max score: ${maxScore}`,
        context ? `Context:\n${context}` : "Context: (none provided)",
        "Student responses:",
        fullResponseText,
      ].join("\n\n");

      const completion = await openai.chat.completions.create({
        model: "gpt-5-nano",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      });

      tokens = completion.usage?.total_tokens || 0;

      const content = completion.choices[0]?.message?.content?.trim() ?? "";
      const parsed = extractJson(content);
      if (!parsed) {
        return {
          score: 0,
          notes: "AI grading failed to return JSON.",
        };
      }

      const rawScore = Number(parsed.score);
      const score = Number.isFinite(rawScore)
        ? Math.min(Math.max(rawScore, 0), maxScore)
        : 0;
      finalScore = score;
      const notes =
        typeof parsed.notes === "string" && parsed.notes.trim()
          ? formatNotes(parsed.notes)
          : "No notes provided.";

      success = true;
      return { score, notes };
    } catch (err) {
      logger.error("[AI] Exam grading failed", err);
      return {
        score: 0,
        notes: "AI grading failed.",
      };
    } finally {
      if (options?.userId && success) {
        const latencyMs = Date.now() - startTime;
        await MetricsService.trackExamGrade(
          options.userId,
          options.examType ?? formName,
          finalScore,
          latencyMs,
          tokens,
          options.guildId,
        );
      }
    }
  }
}
