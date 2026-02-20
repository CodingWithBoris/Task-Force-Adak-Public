/**
 * @file src/scripts/addPdf.ts
 * @description Provides the add pdf maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
// src/scripts/addPdf.ts
import crypto from "crypto";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";

import AiDocumentModel from "../ai/models/aiDocument.models";
import AiContextService from "../ai/services/AiContextService";
import { connectMongo } from "../database/mongo";
import AuditLog from "../utils/AuditLog";
import { InputValidator } from "../utils/InputValidator";
import { loadConfig } from "../utils/configLoader";
import logger from "../utils/logger";

// ---------- CONFIG ----------
const config = loadConfig();
// ----------------------------

type ScriptArgs = {
  filePath: string;
  titleArg?: string;
  force: boolean;
};

/**
 * @description Parses args for maintenance script execution.
 * @param argv - Input argv required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
function parseArgs(argv: string[]): ScriptArgs {
  const args = argv.slice(2);
  const force = args.includes("--force");
  const filtered = args.filter((arg) => arg !== "--force");
  const [filePath, titleArg] = filtered;
  return { filePath, titleArg, force };
}

/**
 * @description Handles pdf text for maintenance script execution.
 * @param data - Input data required to run this routine.
 * @returns Resolves when the routine has finished.
 */
async function extractPdfText(data: Uint8Array): Promise<string> {
  const loadingTask = pdfjsLib.getDocument({ data });
  const pdf = await loadingTask.promise;

  const textParts: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    for (const item of content.items as any[]) {
      if (typeof item.str === "string" && item.str.trim()) {
        textParts.push(item.str.trim());
      }
    }
  }

  return textParts.join("\n");
}

/**
 * @description Handles logic for maintenance script execution.
 * @returns Completes after applying side effects for this routine.
 */
async function main(): Promise<void> {
  const { filePath, titleArg, force } = parseArgs(process.argv);

  if (!filePath) {
    logger.error(
      "Usage: npx ts-node src/scripts/addPdf.ts <path-to-pdf> [title] [--force]",
    );
    process.exit(1);
  }

  const resolvedPath = path.resolve(filePath);

  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`File not found: ${resolvedPath}`);
  }

  if (path.extname(resolvedPath).toLowerCase() !== ".pdf") {
    throw new Error("Provided file is not a PDF");
  }

  const fileBuffer = fs.readFileSync(resolvedPath);
  const hash = crypto.createHash("sha256").update(fileBuffer).digest("hex");
  const source = `${path.basename(resolvedPath)}#${hash.slice(0, 12)}`;

  const rawTitle = titleArg || path.basename(resolvedPath, ".pdf");
  const title = InputValidator.sanitizePrompt(rawTitle, 200);
  if (!title) {
    throw new Error("Title cannot be empty");
  }

  await connectMongo(config.mongoURI);
  logger.info("[AI] Connected to MongoDB");

  const existingCount = await AiDocumentModel.countDocuments({ source }).exec();
  if (existingCount > 0) {
    if (!force) {
      logger.warn(
        `[AI] Document with source ${source} already ingested. Use --force to re-ingest.`,
      );
      return;
    }

    await AiDocumentModel.deleteMany({ source }).exec();
    logger.info(`[AI] Removed ${existingCount} existing chunks for ${source}`);
  }

  const text = await extractPdfText(new Uint8Array(fileBuffer));

  if (!text || !text.trim()) {
    throw new Error("PDF text extraction returned empty content");
  }

  logger.info(`[AI] Extracted ${text.length} characters`);

  await AiContextService.ingestDocument(title, text, source, ["pdf"]);

  await AuditLog.log(
    "system:add-pdf",
    "document_ingested",
    {
      title,
      source,
      tags: ["pdf"],
      length: text.length,
      fileName: path.basename(resolvedPath),
    },
  );

  logger.info(`[AI] PDF "${title}" ingested successfully`);
}

main()
  .catch((err) => {
    logger.error("[AI] Failed to ingest PDF", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await mongoose.disconnect();
      logger.info("[AI] Disconnected from MongoDB");
    } catch (err) {
      logger.warn("[AI] Failed to disconnect from MongoDB", err);
    }
  });
