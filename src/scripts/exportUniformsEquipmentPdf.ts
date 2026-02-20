/**
 * @file src/scripts/exportUniformsEquipmentPdf.ts
 * @description Provides the export uniforms equipment pdf maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import fs from "fs";
import path from "path";
import PDFDocument from "pdfkit";
import { companyUniforms } from "../interactions/components/uniforms";
import { getEquipmentPanelsForExport } from "../interactions/buttons/equipmentButtons";

type ExtractedContent = {
  textBlocks: string[];
  imageUrls: string[];
};

type ComponentLike = {
  content?: string;
  components?: ComponentLike[];
  items?: Array<{
    url?: string;
    media?: { url?: string };
    [key: string]: unknown;
  }>;
  [key: string]: unknown;
};

/**
 * @description Handles from component for maintenance script execution.
 * @param component - Input component required to run this routine.
 * @param out - Input out required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
function extractFromComponent(component: ComponentLike, out: ExtractedContent): void {
  if (!component) return;
  if (typeof component.content === "string") {
    out.textBlocks.push(component.content);
  }

  if (Array.isArray(component.components)) {
    component.components.forEach((child) => extractFromComponent(child, out));
  }

  if (Array.isArray(component.items)) {
    component.items.forEach((item) => {
      if (typeof item.url === "string") out.imageUrls.push(item.url);
      if (typeof item.media?.url === "string") out.imageUrls.push(item.media.url);
    });
  }
}

/**
 * @description Handles container content for maintenance script execution.
 * @param container - Input container required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function extractContainerContent(container: { components?: ComponentLike[] }): ExtractedContent {
  const out: ExtractedContent = { textBlocks: [], imageUrls: [] };
  if (!Array.isArray(container.components)) return out;
  container.components.forEach((component) => extractFromComponent(component, out));
  return out;
}

/**
 * @description Handles markdown for maintenance script execution.
 * @param line - Input line required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function cleanMarkdown(line: string): string {
  return line
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/\[(.*?)\]\((.*?)\)/g, "$1 ($2)")
    .replace(/#+\s*/g, "")
    .trim();
}

/**
 * @description Ensures space for maintenance script execution.
 * @param doc - Input doc required to enforce required conditions.
 * @param neededHeight - Input needed height required to enforce required conditions.
 * @returns Completes after applying side effects for this routine.
 */
function ensureSpace(doc: PDFKit.PDFDocument, neededHeight: number): void {
  const bottom = doc.page.height - doc.page.margins.bottom;
  if (doc.y + neededHeight > bottom) {
    doc.addPage();
  }
}

/**
 * @description Handles heading for maintenance script execution.
 * @param doc - Input doc required to run this routine.
 * @param text - Input text required to run this routine.
 * @param size - Input size required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
function writeHeading(doc: PDFKit.PDFDocument, text: string, size = 16): void {
  ensureSpace(doc, size + 10);
  doc.font("Helvetica-Bold").fontSize(size).text(text);
  doc.moveDown(0.3);
  doc.font("Helvetica").fontSize(11);
}

/**
 * @description Handles paragraph for maintenance script execution.
 * @param doc - Input doc required to run this routine.
 * @param text - Input text required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
function writeParagraph(doc: PDFKit.PDFDocument, text: string): void {
  ensureSpace(doc, 14);
  doc.font("Helvetica").fontSize(11).text(text);
}

/**
 * @description Handles markdown block for maintenance script execution.
 * @param doc - Input doc required to run this routine.
 * @param block - Input block required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
function writeMarkdownBlock(doc: PDFKit.PDFDocument, block: string): void {
  const lines = block.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      doc.moveDown(0.3);
      continue;
    }

    if (line.startsWith("### ")) {
      writeHeading(doc, cleanMarkdown(line.slice(4)), 13);
      continue;
    }
    if (line.startsWith("## ")) {
      writeHeading(doc, cleanMarkdown(line.slice(3)), 14);
      continue;
    }
    if (line.startsWith("# ")) {
      writeHeading(doc, cleanMarkdown(line.slice(2)), 15);
      continue;
    }
    if (line.startsWith("-# ")) {
      writeParagraph(doc, cleanMarkdown(line.slice(3)));
      continue;
    }

    const bulletMatch = line.match(/^[-*]\s+(.*)$/);
    if (bulletMatch) {
      const cleaned = cleanMarkdown(bulletMatch[1]);
      writeParagraph(doc, `• ${cleaned}`);
      continue;
    }

    if (line.startsWith(">")) {
      const cleaned = cleanMarkdown(line.replace(/^>\s?/, ""));
      writeParagraph(doc, `Note: ${cleaned}`);
      continue;
    }

    writeParagraph(doc, cleanMarkdown(line));
  }
}

/**
 * @description Formats company name for maintenance script execution.
 * @param key - Input key required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatCompanyName(key: string): string {
  return key
    .split(/[_-]/g)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * @description Handles image urls for maintenance script execution.
 * @param doc - Input doc required to run this routine.
 * @param urls - Input urls required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
function writeImageUrls(doc: PDFKit.PDFDocument, urls: string[]): void {
  if (!urls.length) return;
  writeHeading(doc, "Images", 12);
  urls.forEach((url) => writeParagraph(doc, url));
  doc.moveDown(0.3);
}

/**
 * @description Generates pdf for maintenance script execution.
 * @returns Completes after applying side effects for this routine.
 */
async function generatePdf(): Promise<void> {
  const outputPath = path.resolve(process.cwd(), "uniforms_and_equipment.pdf");
  const doc = new PDFDocument({ size: "LETTER", margin: 50 });
  const stream = fs.createWriteStream(outputPath);
  doc.pipe(stream);

  doc.font("Helvetica-Bold").fontSize(20).text("TF-A Uniforms & Equipment", { align: "center" });
  doc.moveDown(0.5);
  doc.font("Helvetica").fontSize(10).text(`Generated: ${new Date().toISOString()}`, { align: "center" });
  doc.addPage();

  writeHeading(doc, "Uniforms", 18);

  for (const [companyKey, variants] of Object.entries(companyUniforms)) {
    writeHeading(doc, `${formatCompanyName(companyKey)} Company`, 16);

    for (const variant of variants) {
      const container = variant.build().toJSON() as unknown as { components?: ComponentLike[] };
      const { textBlocks, imageUrls } = extractContainerContent(container);

      textBlocks.forEach((block) => writeMarkdownBlock(doc, block));
      writeImageUrls(doc, imageUrls);
      doc.moveDown(0.8);
    }

    doc.moveDown(0.5);
  }

  doc.addPage();
  writeHeading(doc, "Guns & Equipment", 18);

  const equipmentPanels = getEquipmentPanelsForExport();
  for (const panel of equipmentPanels) {
    writeHeading(doc, panel.title, 15);
    panel.body.forEach((block) => writeMarkdownBlock(doc, block));
    if (panel.image) {
      writeImageUrls(doc, [panel.image]);
    }
    doc.moveDown(0.8);
  }

  doc.end();

  await new Promise<void>((resolve, reject) => {
    stream.on("finish", () => resolve());
    stream.on("error", reject);
  });
}

generatePdf().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("[exportUniformsEquipmentPdf] Failed to generate PDF", err);
  process.exitCode = 1;
});
