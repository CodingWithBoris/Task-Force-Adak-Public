/**
 * @file src/scripts/eidPreview.ts
 * @description Provides the eid preview maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import fs from "fs/promises";
import path from "path";
import { EidKind, EidSpoofTarget, renderEidPreview } from "../utils/eid/eid";
import logger from "../utils/logger";

type ArgMap = Record<string, string | undefined>;

const SUPPORTED_KINDS: EidKind[] = ["military", "civi", "hunter", "opfor", "fake"];
const SPOOFABLE_KINDS: EidSpoofTarget[] = ["military", "civi", "hunter", "opfor"];

/**
 * @description Parses args for maintenance script execution.
 * @returns Returns the computed result for this routine.
 */
function parseArgs(): ArgMap {
  const args: ArgMap = {};
  const parts = process.argv.slice(2);
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part.startsWith("--")) continue;
    const key = part.replace(/^--+/, "");
    const next = parts[i + 1];
    if (next && !next.startsWith("--")) {
      args[key] = next;
      i++;
    } else {
      args[key] = "true";
    }
  }
  return args;
}

/**
 * @description Handles help for maintenance script execution.
 * @returns Completes after applying side effects for this routine.
 */
function printHelp(): void {
  const help = `
Preview an EID card without running the bot.

Usage:
  npm run eid:preview -- --kind military --name "John Doe" --rank "SGT" --company "Echo Co"

Flags:
  --kind [military|civi|hunter|opfor|fake]   Which ID to render (default: military)
  --spoof [military|civi|hunter|opfor]       When kind=fake, which document to imitate
  --name "John Doe"                          Name to print on the card
  --rank "SGT"                               Rank/role label on the card
  --paygrade "E-5"                           Paygrade override (falls back to rank mapping)
  --company "Echo Company"                   Agency/department label (default: Unknown)
  --expires 2026-01-15                       Expiration date (YYYY-MM-DD, default: +6 months)
  --avatar <url|none>                        Photo URL (use "none" to render without one)
  --user <id>                                User id for the filename slug (default: preview)
  --output <dir>                             Where to save the png (default: build/eid-preview)
  --slug <text>                              Optional custom file slug prefix
`;
  logger.info(help.trim());
}

/**
 * @description Handles logic for maintenance script execution.
 * @returns Completes after applying side effects for this routine.
 */
async function main(): Promise<void> {
  const args = parseArgs();
  if (args.help || args.h) {
    printHelp();
    return;
  }

  const kindInput = (args.kind ?? "military") as EidKind;
  if (!SUPPORTED_KINDS.includes(kindInput)) {
    throw new Error(`Unsupported kind "${args.kind}". Use one of: ${SUPPORTED_KINDS.join(", ")}`);
  }

  const spoofInput = args.spoof as EidSpoofTarget | undefined;
  if (spoofInput && !SPOOFABLE_KINDS.includes(spoofInput)) {
    throw new Error(`Unsupported spoof target "${spoofInput}". Use one of: ${SPOOFABLE_KINDS.join(", ")}`);
  }

  const avatarArg = args.avatar ?? args.photo;
  const avatarUrl = avatarArg === "none" || avatarArg === "null" ? null : avatarArg;

  const outputDir = args.output ?? path.join("build", "eid-preview");
  await fs.mkdir(outputDir, { recursive: true });

  const preview = await renderEidPreview({
    kind: kindInput,
    spoof: kindInput === "fake" ? spoofInput : undefined,
    holderName: args.name,
    companyName: args.company,
    rank: args.rank,
    paygrade: args.paygrade,
    expires: args.expires,
    avatarUrl,
    userId: args.user ?? "preview",
    fileSlug: args.slug,
  });

  const outputPath = path.resolve(outputDir, preview.fileName);
  await fs.writeFile(outputPath, preview.buffer);

  const spoofNote = kindInput === "fake" && !spoofInput ? " (spoof target defaulted to civilian)" : "";
  logger.info(`[EID Preview] Saved ${preview.label}${spoofNote} to ${outputPath}`);
  logger.info(`[EID Preview] Doc ID: ${preview.eidNumber} | Expires: ${preview.expires}`);
}

main().catch((err) => {
  logger.error("[EID Preview] Failed to render card:", err);
  process.exit(1);
});
