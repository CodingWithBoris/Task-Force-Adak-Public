/**
 * @file src/utils/eid/eidAssets.ts
 * @description Provides reusable eid assets utilities that centralize shared helper behavior used throughout TF-A features.
 */
import path from "path";
import fs from "fs/promises";
import fsSync from "fs";
const { loadImage, registerFont, GlobalFonts } = require("@napi-rs/canvas");
import { fetchBufferWithLimit, MAX_INBOUND_FILE_BYTES } from "../fileLimits";

const FONT_DIR = path.resolve(__dirname, "..", "..", "assets", "eid", "fonts");
const CWD_FONT_DIR = path.join(process.cwd(), "assets", "eid", "fonts");
const COURIER_PRIME_FAMILY = "Courier Prime";
/**
 * @description Resolves font path for shared utility behavior.
 * @param fileName - Input file name required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
const resolveFontPath = (fileName: string) => {
  const candidates = [path.join(FONT_DIR, fileName), path.join(CWD_FONT_DIR, fileName)];
  for (const candidate of candidates) {
    if (fsSync.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
};

const COURIER_PRIME_REGULAR = resolveFontPath("CourierPrime-Regular.ttf");
const COURIER_PRIME_BOLD = resolveFontPath("CourierPrime-Bold.ttf");
const missingCourierPrimeFiles = [COURIER_PRIME_REGULAR, COURIER_PRIME_BOLD].filter(
  (filePath) => !fsSync.existsSync(filePath)
);
if (missingCourierPrimeFiles.length > 0) {
  console.warn("Courier Prime font files missing:", missingCourierPrimeFiles.join(", "));
}
try {
  if (typeof registerFont === "function") {
    registerFont(COURIER_PRIME_REGULAR, { family: COURIER_PRIME_FAMILY, weight: "400" });
    registerFont(COURIER_PRIME_BOLD, { family: COURIER_PRIME_FAMILY, weight: "700" });
  } else if (GlobalFonts && typeof GlobalFonts.registerFromPath === "function") {
    GlobalFonts.registerFromPath(COURIER_PRIME_REGULAR, COURIER_PRIME_FAMILY);
    GlobalFonts.registerFromPath(COURIER_PRIME_BOLD, COURIER_PRIME_FAMILY);
  } else {
    console.warn("Canvas font registration is unavailable; falling back to system fonts.");
  }

  if (!GlobalFonts || typeof GlobalFonts.has !== "function" || !GlobalFonts.has(COURIER_PRIME_FAMILY)) {
    console.warn("Courier Prime did not register; canvas will fall back to a system font.");
  }
} catch (error) {
  console.warn("Failed to register Courier Prime fonts from:", COURIER_PRIME_REGULAR, COURIER_PRIME_BOLD, error);
}

/**
 * @description Loads image from url for shared utility behavior.
 * @param url - Input url required to load required data.
 * @returns Resolves when the routine has finished.
 */
export async function loadImageFromUrl(url: string) {
  const { buffer } = await fetchBufferWithLimit(url, MAX_INBOUND_FILE_BYTES);
  return loadImage(buffer);
}

/**
 * @description Loads local image for shared utility behavior.
 * @param p - Input p required to load required data.
 * @returns Resolves when the routine has finished.
 */
export async function loadLocalImage(p: string) {
  const buf = await fs.readFile(p);
  return loadImage(buf);
}

/**
 * @description Checks whether remote url meets expected conditions for shared utility behavior.
 * @param value - Input value required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
function isRemoteUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

/**
 * @description Loads avatar image for shared utility behavior.
 * @param urlOrPath - Input url or path required to load required data.
 * @returns Resolves when the routine has finished.
 */
export async function loadAvatarImage(urlOrPath: string) {
  if (isRemoteUrl(urlOrPath)) {
    return loadImageFromUrl(urlOrPath);
  }
  const resolved = path.isAbsolute(urlOrPath) ? urlOrPath : path.join(process.cwd(), urlOrPath);
  return loadLocalImage(resolved);
}
