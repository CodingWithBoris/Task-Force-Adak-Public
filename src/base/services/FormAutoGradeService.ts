/**
 * @file src/base/services/FormAutoGradeService.ts
 * @description Provides the form auto grade service service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import cron from "node-cron";
import {
  ContainerBuilder,
  MessageFlagsBitField,
  TextDisplayBuilder,
} from "discord.js";
import CustomClient from "../classes/CustomClient";
import FormAutoGradeStateModel from "../schemas/FormAutoGradeState";
import FormExamResultModel from "../schemas/FormExamResult";
import GoogleFormsService from "./GoogleFormsService";
import AiExamGraderService from "../../ai/services/AiExamGraderService";
import logger from "../../utils/logger";
import AuditLog from "../../utils/AuditLog";

const DEFAULT_CRON = "*/1 * * * *";

/**
 * @description Parses score cell for service orchestration.
 * @param value - Input value required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
function parseScoreCell(value: string): { score: number; max?: number } {
  const trimmed = value?.trim();
  if (!trimmed) return { score: 0 };

  const ratioMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*(?:\/|out of)\s*(\d+(?:\.\d+)?)/i);
  if (ratioMatch) {
    return {
      score: Number(ratioMatch[1]),
      max: Number(ratioMatch[2]),
    };
  }

  const asNumber = Number(trimmed);
  if (Number.isFinite(asNumber)) return { score: asNumber };

  return { score: 0 };
}

/**
 * @description Handles column index for service orchestration.
 * @param headers - Input headers required to run this routine.
 * @param column - Input column required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function findColumnIndex(
  headers: string[],
  column?: string | number,
): number | null {
  if (typeof column === "number") {
    return column > 0 ? column - 1 : null;
  }
  if (typeof column === "string") {
    const lowered = column.trim().toLowerCase();
    const idx = headers.findIndex((header) => header.trim().toLowerCase() === lowered);
    return idx >= 0 ? idx : null;
  }
  return null;
}

/**
 * @description Builds response text for service orchestration.
 * @param headers - Input headers required to build the required output.
 * @param row - Input row required to build the required output.
 * @param options - Input options required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildResponseText(
  headers: string[],
  row: string[],
  options?: { includeHeaders?: Set<string>; excludeIndices?: Set<number> },
): string {
  const lines: string[] = [];
  headers.forEach((header, idx) => {
    if (options?.excludeIndices?.has(idx)) return;
    const value = row[idx] ?? "";
    if (!header) return;
    if (options?.includeHeaders && !options.includeHeaders.has(header)) return;
    if (!value) return;
    lines.push(`${header}: ${value}`);
  });
  return lines.join("\n");
}

export default class FormAutoGradeService {
  private formsService: GoogleFormsService;

    /**
 * @description Initializes FormAutoGradeService with dependencies required for service orchestration.
 * @param client - Input client required to run this routine.
 */
constructor(private client: CustomClient) {
    this.formsService = new GoogleFormsService(client);
    this.schedule();
  }

    /**
 * @description Handles logic for service orchestration.
 * @returns Completes after applying side effects for this routine.
 */
private schedule(): void {
    const cronExpr = this.client.config.formsAutoGrade?.pollCron ?? DEFAULT_CRON;
    if (!cron.validate(cronExpr)) {
      logger.warn(`[FormAutoGrade] Invalid cron "${cronExpr}" - skipping scheduling.`);
      return;
    }
    cron.schedule(cronExpr, () =>
      this.pollAll().catch((err) => logger.error("[FormAutoGrade] Poll failed", err)),
    );
  }

    /**
 * @description Handles all for service orchestration.
 * @returns Completes after applying side effects for this routine.
 */
public async pollAll(): Promise<void> {
    const config = this.client.config.formsAutoGrade;
    if (!config?.forms?.length) return;

    for (const form of config.forms) {
      try {
        await this.processForm(form);
      } catch (err) {
        logger.error(`[FormAutoGrade] Failed processing form ${form.formId}`, err);
      }
    }
  }

    /**
 * @description Processes form for service orchestration.
 * @param form - Input form required to process incoming data.
 * @returns Completes after applying side effects for this routine.
 */
private async processForm(form: any): Promise<void> {
    const logChannelId = this.client.config.formsAutoGrade?.logChannelId;
    if (!logChannelId) return;

    const logChannel = await this.client.channels.fetch(logChannelId).catch(() => null);
    if (!logChannel || !logChannel.isTextBased()) {
      logger.warn("[FormAutoGrade] Log channel missing or invalid.");
      return;
    }
    const guildId = "guildId" in logChannel ? logChannel.guildId : undefined;

    const sheetId =
      form.responseSheetId ?? (await this.formsService.getLinkedSheetId(form.formId));
    if (!sheetId) {
      logger.warn(`[FormAutoGrade] No linked sheet for form ${form.formId}`);
      return;
    }

    const sheetName =
      form.responseSheetName ?? (await this.formsService.getSheetName(sheetId));
    if (!sheetName) {
      logger.warn(`[FormAutoGrade] No sheet name for form ${form.formId}`);
      return;
    }

    const headers = await this.formsService.getHeaderRow(sheetId, sheetName);
    if (!headers.length) {
      logger.warn(`[FormAutoGrade] No headers found for form ${form.formId}`);
      return;
    }

    const scoreIdx =
      findColumnIndex(headers, form.scoreColumn ?? "Score");
    const respondentIdx =
      findColumnIndex(headers, form.respondentColumn) ?? 1;

    const state = await FormAutoGradeStateModel.findOne({ formId: form.formId }).exec();
    const lastRow = state?.lastRow ?? 1;
    const startRow = Math.max(2, lastRow + 1);
    const rows = await this.formsService.getRows(sheetId, sheetName, startRow);

    if (!rows.length) return;

    let currentRow = startRow;
    for (const row of rows) {
      const existing = await FormExamResultModel.findOne({
        formId: form.formId,
        responseRow: currentRow,
      }).lean();
      if (existing) {
        currentRow += 1;
        continue;
      }

      const responses: Record<string, string> = {};
      headers.forEach((header, idx) => {
        if (!header) return;
        responses[header] = row[idx] ?? "";
      });

      const respondentName = row[respondentIdx] ?? "Unknown";
      const scoreCell = scoreIdx !== null ? row[scoreIdx] ?? "" : "";
      const parsedScore = parseScoreCell(scoreCell);
      const autoScore = parsedScore.score;
      const autoMax = form.autoScoreMax ?? parsedScore.max ?? 0;
      const aiMax = form.aiMaxScore ?? 100;

      const excludeIndices = new Set<number>();
      if (scoreIdx !== null) excludeIndices.add(scoreIdx);
      const freeHeaders: Set<string> | null =
        Array.isArray(form.freeResponseQuestions) && form.freeResponseQuestions.length
          ? new Set(form.freeResponseQuestions.map((val: string) => String(val)))
          : null;
      const freeText = buildResponseText(headers, row, {
        includeHeaders: freeHeaders ?? undefined,
        excludeIndices,
      });
      const allText = buildResponseText(headers, row, { excludeIndices });
      const responseText =
        freeText && freeText !== allText
          ? `Free-response questions (grade these only):\n${freeText}\n\nOther responses (do not grade):\n${allText}`
          : allText;
      const aiResult = await AiExamGraderService.grade(
        form.name ?? form.formId,
        aiMax,
        responseText,
        freeHeaders?.size ?? undefined,
        {
          userId: "system:auto-grade",
          guildId,
          examType: form.name ?? form.formId,
        },
      );

      const totalScoreRaw = autoScore + aiResult.score;
      const totalMax = autoMax + aiMax;
      const totalScore =
        totalMax > 0 ? Math.min(totalScoreRaw, totalMax) : totalScoreRaw;
      const percent =
        totalMax > 0 ? Math.round((totalScore / totalMax) * 1000) / 10 : undefined;
      const passThreshold = form.passThreshold ?? 70;
      const passed =
        percent !== undefined ? percent >= passThreshold : totalScore >= passThreshold;

      await FormExamResultModel.create({
        formId: form.formId,
        formName: form.name ?? form.formId,
        responseRow: currentRow,
        respondentName,
        autoScore,
        autoScoreMax: autoMax || undefined,
        aiScore: aiResult.score,
        aiMaxScore: aiMax,
        totalScore,
        totalMax: totalMax || undefined,
        percent,
        passed,
        aiNotes: aiResult.notes,
        responses,
      });

      await AuditLog.log(
        "system:auto-grade",
        "exam_graded",
        {
          formId: form.formId,
          formName: form.name ?? form.formId,
          respondentName,
          aiScore: aiResult.score,
          aiMaxScore: aiMax,
          totalScore,
          totalMax,
          percent,
          passed,
        },
        guildId,
        logChannelId,
      );

      const lines = [
        "# Form Auto-Grade",
        `**Form:** ${form.name ?? form.formId}`,
        `**Respondent:** ${respondentName}`,
        `**Auto Score:** ${autoScore}${autoMax ? ` / ${autoMax}` : ""}`,
        `**AI Score:** ${aiResult.score} / ${aiMax}`,
        `**Total:** ${totalScore}${totalMax ? ` / ${totalMax}` : ""}${percent !== undefined ? ` (${percent}%)` : ""}`,
        `**Result:** ${passed ? "PASS" : "FAIL"}`,
        `**Notes:** ${aiResult.notes}`,
      ];

      const container = new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent(lines.join("\n")),
      );

      await (logChannel as any).send({
        components: [container],
        flags: MessageFlagsBitField.Flags.IsComponentsV2,
      });

      currentRow += 1;
    }

    await FormAutoGradeStateModel.updateOne(
      { formId: form.formId },
      {
        formId: form.formId,
        sheetId,
        sheetName,
        lastRow: currentRow - 1,
      },
      { upsert: true },
    ).exec();
  }
}
