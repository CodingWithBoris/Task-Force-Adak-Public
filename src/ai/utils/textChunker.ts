/**
 * @file src/ai/utils/textChunker.ts
 * @description Provides helper utilities for text chunker to support TF-A AI preprocessing, formatting, and shared pipeline behavior.
 */
/**
 * @description Handles long chunk for shared utility behavior.
 * @param text - Input text required to run this routine.
 * @param maxLength - Input max length required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function splitLongChunk(text: string, maxLength: number): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (start < text.length) {
    let end = Math.min(start + maxLength, text.length);

    if (end < text.length) {
      const slice = text.slice(start, end);
      const breakCandidates = [
        slice.lastIndexOf("\n"),
        slice.lastIndexOf(". "),
        slice.lastIndexOf("? "),
        slice.lastIndexOf("! "),
        slice.lastIndexOf(" "),
      ];
      const breakIdx = Math.max(...breakCandidates);
      if (breakIdx > Math.max(0, slice.length - 200)) {
        end = start + breakIdx + 1;
      }
    }

    const chunk = text.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    start = end;
    while (start < text.length && /\s/.test(text[start] ?? "")) start += 1;
  }

  return chunks;
}

/**
 * @description Handles text for shared utility behavior.
 * @param text - Input text required to run this routine.
 * @param maxLength - Input max length required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function chunkText(text: string, maxLength = 800): string[] {
  const chunks: string[] = [];
  let buffer = "";

  for (const paragraph of text.split(/\n{2,}/)) {
    const trimmed = paragraph.trim();
    if (!trimmed) continue;

    if (trimmed.length > maxLength) {
      if (buffer.trim()) {
        chunks.push(buffer.trim());
        buffer = "";
      }
      chunks.push(...splitLongChunk(trimmed, maxLength));
      continue;
    }

    if ((buffer + "\n\n" + trimmed).trim().length > maxLength) {
      if (buffer.trim()) chunks.push(buffer.trim());
      buffer = trimmed;
    } else {
      buffer = buffer ? `${buffer}\n\n${trimmed}` : trimmed;
    }
  }

  if (buffer.trim()) chunks.push(buffer.trim());
  return chunks;
}
