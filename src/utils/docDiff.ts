/**
 * @file src/utils/docDiff.ts
 * @description Provides reusable doc diff utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { diffLines } from "diff";

const DEFAULT_MAX_CHARS = 120_000;

export type DocDiffResult = {
  text: string;
  truncated: boolean;
};

/**
 * @description Builds doc diff for shared utility behavior.
 * @param oldText - Input old text required to build the required output.
 * @param newText - Input new text required to build the required output.
 * @param maxChars - Input max chars required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildDocDiff(
  oldText: string,
  newText: string,
  maxChars: number = DEFAULT_MAX_CHARS,
): DocDiffResult {
  const parts = diffLines(oldText ?? "", newText ?? "");
  const lines: string[] = [
    "Diff (only changed lines):",
    "Prefix + = added, - = removed",
    "",
  ];

  for (const part of parts) {
    if (!part.added && !part.removed) continue;
    const prefix = part.added ? "+" : "-";
    const chunkLines = part.value.split(/\r?\n/);
    for (const line of chunkLines) {
      if (!line) continue;
      lines.push(`${prefix} ${line}`);
    }
  }

  if (lines.length <= 3) {
    lines.push("No textual changes detected.");
  }

  let text = lines.join("\n");
  let truncated = false;
  if (text.length > maxChars) {
    text = `${text.slice(0, maxChars)}\n\n[Diff truncated at ${maxChars} characters]`;
    truncated = true;
  }

  return { text, truncated };
}
