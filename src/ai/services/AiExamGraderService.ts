import "dotenv/config";
import OpenAI from "openai";
import logger from "../../utils/logger";
import AiSearchService from "./AiSearchService";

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
  static async grade(
    formName: string,
    maxScore: number,
    fullResponseText: string,
    questionCount?: number,
  ): Promise<ExamGradeResult> {
    try {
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
      const notes =
        typeof parsed.notes === "string" && parsed.notes.trim()
          ? formatNotes(parsed.notes)
          : "No notes provided.";

      return { score, notes };
    } catch (err) {
      logger.error("[AI] Exam grading failed", err);
      return {
        score: 0,
        notes: "AI grading failed.",
      };
    }
  }
}
