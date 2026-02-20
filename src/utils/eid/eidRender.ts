/**
 * @file src/utils/eid/eidRender.ts
 * @description Provides reusable eid render utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { AttachmentBuilder } from "discord.js";
import { CivilianFields, RealEidKind } from "./eidTypes";
import { LAYOUTS } from "./eidLayouts";
import { formatDisplayDate } from "./eidDates";
import { loadAvatarImage, loadLocalImage } from "./eidAssets";
const { createCanvas } = require("@napi-rs/canvas");

type RenderData = {
  fileKind?: string;
  label: string;
  holderName: string;
  companyName: string;
  rankLabel: string;
  rankIconPath?: string;
  paygrade: string;
  eidNumber: string;
  expires: string;
  userId: string;
  avatarUrl?: string;
  civilianFields?: CivilianFields;
};

type RenderCardOutput = {
  buffer: Buffer;
  fileName: string;
};

/**
 * @description Renders card for shared utility behavior.
 * @param kind - Input kind required to render output content.
 * @param data - Input data required to render output content.
 * @returns Resolves when the routine has finished.
 */
export async function renderCard(kind: RealEidKind, data: RenderData): Promise<AttachmentBuilder> {
  const { buffer, fileName } = await renderCardBuffer(kind, data);
  return new AttachmentBuilder(buffer, { name: fileName });
}

/**
 * @description Renders card buffer for shared utility behavior.
 * @param kind - Input kind required to render output content.
 * @param data - Input data required to render output content.
 * @returns Resolves when the routine has finished.
 */
export async function renderCardBuffer(kind: RealEidKind, data: RenderData): Promise<RenderCardOutput> {
  const layout = LAYOUTS[kind];
  const base = await loadLocalImage(layout.basePath);
  const textColor = kind === "civi" ? "#ffffff" : "#000000";
  const fontFamily = kind === "civi" ? "\"Courier Prime\", monospace" : "Arial, sans-serif";

  const canvas = createCanvas(base.width, base.height);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(base, 0, 0);

    /**
 * @description Handles logic for shared utility behavior.
 * @param text - Input text required to run this routine.
 * @param x - Input x required to run this routine.
 * @param y - Input y required to run this routine.
 * @param size - Input size required to run this routine.
 * @param align - Input align required to run this routine.
 * @returns Returns the computed result for this routine.
 */
const draw = (text: string, x: number, y: number, size = 18, align: CanvasTextAlign = "left") => {
    const resolvedSize = kind === "civi" ? 20 : size;
    ctx.font = `${resolvedSize}px ${fontFamily}`;
    ctx.fillStyle = textColor;
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
  };

  const w = base.width;
  const h = base.height;

  const useCivilianFields = kind === "civi" && data.civilianFields && layout.civilianFields;

  if (!useCivilianFields) {
    draw(data.holderName, w * layout.name.x, h * layout.name.y, layout.name.size, "left");
  }

  if (data.avatarUrl) {
    try {
      const avatarImg = await loadAvatarImage(data.avatarUrl);
      const boxX = w * layout.avatar.x;
      const boxY = h * layout.avatar.y;
      const boxSize = Math.min(w * layout.avatar.size, h * layout.avatar.size);
      const scale = Math.max(boxSize / avatarImg.width, boxSize / avatarImg.height);
      const drawWidth = avatarImg.width * scale;
      const drawHeight = avatarImg.height * scale;
      const offsetX = boxX - (drawWidth - boxSize) / 2;
      const offsetY = boxY - (drawHeight - boxSize) / 2;

      ctx.save();
      ctx.beginPath();
      ctx.rect(boxX, boxY, boxSize, boxSize);
      ctx.clip();
      ctx.drawImage(avatarImg, offsetX, offsetY, drawWidth, drawHeight);
      ctx.restore();
    } catch {
      // ignore avatar failures
    }
  }

  if (useCivilianFields) {
    const dateLabels = new Set(["Date of Birth", "Issued On", "Expires On"]);
    const fields = [
      { label: "NO.", value: data.civilianFields?.number ?? "N/A" },
      { label: "Nationality", value: data.civilianFields?.nationality ?? "N/A" },
      { label: "Name", value: data.civilianFields?.name ?? "N/A" },
      { label: "Surname", value: data.civilianFields?.surname ?? "N/A" },
      { label: "Sex", value: data.civilianFields?.sex ?? "N/A" },
      { label: "Date of Birth", value: data.civilianFields?.dateOfBirth ?? "N/A" },
      { label: "Place of Birth", value: data.civilianFields?.placeOfBirth ?? "N/A" },
      { label: "Issued On", value: data.civilianFields?.issuedOn ?? "N/A" },
      { label: "Expires On", value: data.civilianFields?.expiresOn ?? "N/A" },
    ];

    const fieldLayout = layout.civilianFields ?? { x: 0.5, y: 0.22, lineHeight: 0.025, size: 16 };
    const startX = w * fieldLayout.x;
    let y = h * fieldLayout.y;
    const lineHeight = h * fieldLayout.lineHeight;
    for (const field of fields) {
      const value = dateLabels.has(field.label) ? formatDisplayDate(field.value) : field.value;
      draw(`${field.label}: ${value}`, startX, y, fieldLayout.size, "left");
      y += lineHeight;
    }
  } else {
    const rightX = w * layout.rightColumn.x;
    const rows = layout.rightColumn.rows;
    draw("Affiliation", rightX, h * rows.affiliation, layout.rightColumn.labelSize, "left");
    draw("Uniformed", rightX, h * rows.uniformed, layout.rightColumn.valueSize, "left");
    draw("Service", rightX, h * rows.service, layout.rightColumn.valueSize, "left");
    draw("Agency/Department", rightX, h * rows.agency, layout.rightColumn.labelSize, "left");
    draw(data.companyName, rightX, h * rows.company, layout.rightColumn.valueSize, "left");
    draw("Expiring Date", rightX, h * rows.expiresLabel, layout.rightColumn.labelSize, "left");
    draw(formatDisplayDate(data.expires), rightX, h * rows.expires, layout.rightColumn.valueSize, "left");

    draw(`Paygrade`, w * layout.paygrade.label[0], h * layout.paygrade.label[1], layout.paygrade.size, "center");
    draw(`${data.paygrade}`, w * layout.paygrade.value[0], h * layout.paygrade.value[1], layout.paygrade.size, "center");

    draw(`Rank`, w * layout.rank.label[0], h * layout.rank.label[1], layout.rank.size, "center");
    const rankText = `${data.rankLabel}`;
    const rankFontSize = kind === "civi" ? 5.9 : layout.rank.size;
    ctx.font = `${rankFontSize}px ${fontFamily}`;
    ctx.fillStyle = textColor;
    ctx.textAlign = "left";
    const metrics = ctx.measureText(rankText);
    const ascent = metrics.actualBoundingBoxAscent || rankFontSize * 0.8;
    const descent = metrics.actualBoundingBoxDescent || rankFontSize * 0.2;
    const iconHeight = ascent + descent;
    const rankTextY = h * layout.rank.value[1];
    const rankCenterX = w * layout.rank.value[0];
    let iconWidth = 0;
    let iconSpacing = 0;
    let startX = rankCenterX - metrics.width / 2;
    if (data.rankIconPath) {
      try {
        const icon = await loadLocalImage(data.rankIconPath);
        const aspect = icon.width / icon.height;
        iconWidth = iconHeight * aspect;
        iconSpacing = rankFontSize * 0.15;
        const groupWidth = iconWidth + iconSpacing + metrics.width;
        startX = rankCenterX - groupWidth / 2;
        const iconY = rankTextY - ascent;
        ctx.drawImage(icon, startX, iconY, iconWidth, iconHeight);
      } catch {
        // ignore missing rank icon
      }
    }
    ctx.fillText(rankText, startX + iconWidth + iconSpacing, rankTextY);
  }

  draw(
    `Doc ID: ${data.eidNumber}`,
    w * layout.docId.x,
    h * layout.docId.y,
    layout.docId.size,
    layout.docId.align ?? "left"
  );

  const buffer = canvas.toBuffer("image/png");
  const fileSlug = data.fileKind ?? kind;
  return { buffer, fileName: `eid-${fileSlug}-${data.userId}.png` };
}
