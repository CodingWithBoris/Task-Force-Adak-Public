// src/scripts/addPdf.ts
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";

import AiContextService from "../ai/services/AiContextService";
import { loadConfig } from "../utils/configLoader";

// ---------- CONFIG ----------
const config = loadConfig();
// ----------------------------

async function extractPdfText(filePath: string): Promise<string> {
  const data = new Uint8Array(fs.readFileSync(filePath));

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

async function main(): Promise<void> {
  const [, , filePath, titleArg] = process.argv;

  if (!filePath) {
    console.error(
      "Usage: npx ts-node src/scripts/addPdf.ts <path-to-pdf> [title]",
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

  const title = titleArg || path.basename(resolvedPath, ".pdf");

  await mongoose.connect(config.mongoURI);
  console.log("[AI] Connected to MongoDB");

  const text = await extractPdfText(resolvedPath);

  if (!text || !text.trim()) {
    throw new Error("PDF text extraction returned empty content");
  }

  console.log(`[AI] Extracted ${text.length} characters`);

  await AiContextService.ingestDocument(
    title,
    text,
    path.basename(resolvedPath),
    ["pdf"],
  );

  console.log(`[AI] PDF "${title}" ingested successfully`);

  await mongoose.disconnect();
  console.log("[AI] Disconnected from MongoDB");
}

main().catch(async (err) => {
  console.error("[AI] Failed to ingest PDF:", err);
  try {
    await mongoose.disconnect();
  } catch {}
  process.exit(1);
});
