/**
 * @file src/scripts/forceCaseDocLog.ts
 * @description Provides the force case doc log maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import {
  AttachmentBuilder,
  ContainerBuilder,
  Events,
  MessageFlagsBitField,
  TextDisplayBuilder,
} from "discord.js";
import mongoose from "mongoose";
import crypto from "crypto";
import CustomClient from "../base/classes/CustomClient";
import InvestigationCaseModel from "../base/schemas/InvestigationCase";
import InvestigatorProfileModel from "../base/schemas/InvestigatorProfile";
import GoogleDocsService from "../base/services/GoogleDocsService";
import { getCaseLogChannelId } from "../utils/caseConfig";
import { buildDocDiff } from "../utils/docDiff";
import logger from "../utils/logger";

/**
 * @description Handles text for maintenance script execution.
 * @param text - Input text required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function hashText(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex");
}

/**
 * @description Resolves editor label for maintenance script execution.
 * @param email - Input email required to resolve runtime values.
 * @returns Resolves when the routine has finished.
 */
async function resolveEditorLabel(email?: string): Promise<string> {
  if (!email) return "Unknown Discord ID";
  const profile = await InvestigatorProfileModel.findOne({ emails: email }).lean();
  if (!profile?.discordId) return "Unknown Discord ID";
  return `<@${profile.discordId}> | ${profile.discordId}`;
}

/**
 * @description Handles logic for maintenance script execution.
 * @returns Completes after applying side effects for this routine.
 */
async function main(): Promise<void> {
  const client = new CustomClient();
  const token =
    process.env.TOKEN ||
    process.env.DISCORD_TOKEN ||
    client.config.token;

  if (!token) {
    throw new Error("Missing token. Set TOKEN/DISCORD_TOKEN or config.token.");
  }
  if (!client.config.mongoURI) {
    throw new Error("Missing mongoURI in config.");
  }

  client.once(Events.ClientReady, async () => {
    try {
      await mongoose.connect(client.config.mongoURI);

      const logChannelId = getCaseLogChannelId(client.config);
      if (!logChannelId) {
        throw new Error("caseSystem.logChannelId is missing in config.");
      }

      const channel = await client.channels.fetch(logChannelId).catch(() => null);
      if (!channel || !channel.isTextBased() || channel.isDMBased()) {
        throw new Error("Log channel is missing or not a guild text channel.");
      }

      const target = process.argv[2];
      let record = null;
      if (target) {
        record = await InvestigationCaseModel.findById(target).lean();
        if (!record) {
          record = await InvestigationCaseModel.findOne({ docId: target }).lean();
        }
      } else {
        record = await InvestigationCaseModel.findOne({
          docId: { $exists: true, $ne: null },
        })
          .sort({ updatedAt: -1 })
          .lean();
      }

      if (!record || !record.docId) {
        throw new Error("No case with a linked document was found.");
      }

      const docsService = new GoogleDocsService(client);
      const docText = await docsService.fetchDocumentText(record.docId);
      const { email, modifiedTime } = await docsService.getLastEditor(record.docId);
      const editorLabel = await resolveEditorLabel(email);
      const docUrl =
        record.docUrl ?? `https://docs.google.com/document/d/${record.docId}/edit`;

      const diff = buildDocDiff(record.lastDocText ?? "", docText);
      const diffFile = new AttachmentBuilder(Buffer.from(diff.text, "utf8"), {
        name: `case-${record._id}-diff.txt`,
      });

      const summary =
        typeof record.lastDocContentLength === "number"
          ? `Forced log. Content length ${record.lastDocContentLength} -> ${docText.length}.`
          : `Forced log. Content length ${docText.length}.`;

      const lines = [
        "# Case Document Updated (Forced)",
        `**Notice:** This document was changed by ${editorLabel}.`,
        `**Document:** ${docUrl}`,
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

      const sent = await channel.send({
        components: [container],
        flags: MessageFlagsBitField.Flags.IsComponentsV2,
        files: [diffFile],
      });
      if (!sent?.attachments?.size) {
        await channel.send({
          content: "Diff file attached:",
          files: [diffFile],
        });
      }

      const newHash = hashText(docText);
      await InvestigationCaseModel.updateOne(
        { _id: record._id },
        {
          lastDocHash: newHash,
          lastDocText: docText,
          lastDocContentLength: docText.length,
          lastDocSyncAt: new Date(),
        },
      ).exec();

      logger.info("[forceCaseDocLog] Forced log sent.");
    } catch (err) {
      logger.error("[forceCaseDocLog] Failed", err);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect().catch(() => null);
      client.destroy();
    }
  });

  await client.login(token);
}

main().catch((err) => {
  logger.error("[forceCaseDocLog] Unhandled error", err);
  process.exit(1);
});
