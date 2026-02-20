/**
 * @file src/base/services/CaseDocSyncService.ts
 * @description Provides the case doc sync service service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import cron from "node-cron";
import crypto from "crypto";
import {
  AttachmentBuilder,
  ContainerBuilder,
  MessageFlagsBitField,
  TextDisplayBuilder,
} from "discord.js";
import CustomClient from "../classes/CustomClient";
import InvestigationCaseModel from "../schemas/InvestigationCase";
import InvestigatorProfileModel from "../schemas/InvestigatorProfile";
import GoogleDocsService from "./GoogleDocsService";
import { getCaseLogChannelId } from "../../utils/caseConfig";
import logger from "../../utils/logger";
import { buildDocDiff } from "../../utils/docDiff";

const DEFAULT_CRON = "0 12 * * 0";

/**
 * @description Handles text for service orchestration.
 * @param text - Input text required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function hashText(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex");
}

/**
 * @description Handles change for service orchestration.
 * @param oldLen - Input old len required to run this routine.
 * @param newLen - Input new len required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function summarizeChange(oldLen: number | undefined, newLen: number): string {
  if (typeof oldLen !== "number") return "Document updated.";
  if (oldLen === newLen) return "Document updated (content length unchanged).";
  return `Content length changed from ${oldLen} to ${newLen}.`;
}

/**
 * @description Resolves editor label for service orchestration.
 * @param email - Input email required to resolve runtime values.
 * @returns Resolves when the routine has finished.
 */
async function resolveEditorLabel(email?: string): Promise<string> {
  if (!email) return "Unknown Discord ID";
  const profile = await InvestigatorProfileModel.findOne({ emails: email }).lean();
  if (!profile?.discordId) return "Unknown Discord ID";
  return `<@${profile.discordId}> | ${profile.discordId}`;
}

export default class CaseDocSyncService {
  private docsService: GoogleDocsService;

    /**
 * @description Initializes CaseDocSyncService with dependencies required for service orchestration.
 * @param client - Input client required to run this routine.
 */
constructor(private client: CustomClient) {
    this.docsService = new GoogleDocsService(client);
    this.schedule();
  }

    /**
 * @description Handles logic for service orchestration.
 * @returns Completes after applying side effects for this routine.
 */
private schedule(): void {
    const cronExpr = this.client.config.caseSystem?.weeklySyncCron ?? DEFAULT_CRON;
    if (!cron.validate(cronExpr)) {
      logger.warn(`[CaseDocSync] Invalid cron expression "${cronExpr}" - skipping scheduling.`);
      return;
    }
    cron.schedule(cronExpr, () =>
      this.syncAll().catch((err) => logger.error("[CaseDocSync] Sync failed", err)),
    );
  }

    /**
 * @description Synchronizes all for service orchestration.
 * @returns Completes after applying side effects for this routine.
 */
private async syncAll(): Promise<void> {
    const logChannelId = getCaseLogChannelId(this.client.config);
    if (!logChannelId) {
      logger.warn("[CaseDocSync] Log channel not configured.");
      return;
    }

    const logChannel = await this.client.channels.fetch(logChannelId).catch(() => null);
    if (!logChannel || !logChannel.isTextBased()) {
      logger.warn("[CaseDocSync] Log channel is missing or not text-based.");
      return;
    }

    const cases = await InvestigationCaseModel.find({
      docId: { $exists: true, $ne: null },
    }).lean();

    for (const record of cases) {
      if (!record.docId) continue;

      let docText = "";
      try {
        docText = await this.docsService.fetchDocumentText(record.docId);
      } catch (err) {
        logger.warn(`[CaseDocSync] Failed to fetch doc ${record.docId}`, err);
        continue;
      }

      const newHash = hashText(docText);
      if (record.lastDocHash && record.lastDocHash === newHash) {
        continue;
      }

      const { email, modifiedTime } = await this.docsService.getLastEditor(record.docId);
      const editorLabel = await resolveEditorLabel(email);
      const summary = summarizeChange(record.lastDocContentLength, docText.length);
      const diff = buildDocDiff(record.lastDocText ?? "", docText);
      const diffFile = new AttachmentBuilder(Buffer.from(diff.text, "utf8"), {
        name: `case-${record._id}-diff.txt`,
      });

      await InvestigationCaseModel.updateOne(
        { _id: record._id },
        {
          lastDocHash: newHash,
          lastDocText: docText,
          lastDocContentLength: docText.length,
          lastDocSyncAt: new Date(),
        },
      ).exec();

      const lines = [
        `# Case Document Updated`,
        `**Notice:** This document was changed by ${editorLabel}.`,
        record.docUrl ? `**Document:** ${record.docUrl}` : `**Document ID:** ${record.docId}`,
        `**Editor:** ${editorLabel}`,
        `**Timestamp:** ${modifiedTime ?? new Date().toISOString()}`,
        "",
        `**Summary:** ${summary}`,
        `**Diff File:** Attached`,
        `**Case ID:** ${String(record._id)}`,
      ];

      const container = new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent(lines.join("\n")),
      );

      const sent = await (logChannel as any).send({
        components: [container],
        flags: MessageFlagsBitField.Flags.IsComponentsV2,
        files: [diffFile],
      });
      if (!sent?.attachments?.size) {
        await (logChannel as any).send({
          content: "Diff file attached:",
          files: [diffFile],
        });
      }
    }
  }
}
