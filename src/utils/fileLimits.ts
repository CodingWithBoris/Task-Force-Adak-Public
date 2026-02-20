/**
 * @file src/utils/fileLimits.ts
 * @description Provides reusable file limits utilities that centralize shared helper behavior used throughout TF-A features.
 */
export const MAX_INBOUND_FILE_BYTES = 5 * 1024 * 1024;

export class FileTooLargeError extends Error {
  limitBytes: number;

    /**
 * @description Initializes FileTooLargeError with dependencies required for shared utility behavior.
 * @param limitBytes - Input limit bytes required to run this routine.
 */
constructor(limitBytes: number) {
    super(`File exceeds ${formatBytes(limitBytes)} limit.`);
    this.name = "FileTooLargeError";
    this.limitBytes = limitBytes;
  }
}

/**
 * @description Formats bytes for shared utility behavior.
 * @param bytes - Input bytes required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${bytes}B`;
}

/**
 * @description Handles size within limit for shared utility behavior.
 * @param size - Input size required to run this routine.
 * @param limit - Input limit required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
export function assertSizeWithinLimit(size: number, limit = MAX_INBOUND_FILE_BYTES): void {
  if (size > limit) {
    throw new FileTooLargeError(limit);
  }
}

/**
 * @description Fetches buffer with limit for shared utility behavior.
 * @param url - Input url required to fetch required data.
 * @param limit - Input limit required to fetch required data.
 * @returns Resolves when the routine has finished.
 */
export async function fetchBufferWithLimit(
  url: string,
  limit = MAX_INBOUND_FILE_BYTES
): Promise<{ buffer: Buffer; contentType: string | null }> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch (${res.status})`);
  }
  const contentType = res.headers.get("content-type");

  const lengthHeader = res.headers.get("content-length");
  if (lengthHeader) {
    const length = Number(lengthHeader);
    if (Number.isFinite(length) && length > limit) {
      throw new FileTooLargeError(limit);
    }
  }

  if (!res.body) {
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > limit) {
      throw new FileTooLargeError(limit);
    }
    return { buffer: buf, contentType };
  }

  const reader = res.body.getReader();
  const chunks: Buffer[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.length;
      if (total > limit) {
        try {
          await reader.cancel();
        } catch {
          // ignore cancel errors
        }
        throw new FileTooLargeError(limit);
      }
      chunks.push(Buffer.from(value));
    }
  }

  return { buffer: Buffer.concat(chunks, total), contentType };
}
