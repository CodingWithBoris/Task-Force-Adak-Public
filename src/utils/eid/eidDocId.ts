/**
 * @file src/utils/eid/eidDocId.ts
 * @description Provides reusable eid doc id utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { createHash, randomBytes } from "crypto";
import { DocIdPayload } from "./eidTypes";

const DOC_ID_VERSION = "v1";

/**
 * @description Builds doc id for shared utility behavior.
 * @param payload - Input payload required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildDocId(payload: DocIdPayload): string {
  const payloadString = [
    DOC_ID_VERSION,
    payload.kind,
    payload.companyName,
    payload.paygrade,
    payload.expires,
    payload.rankLabel,
    payload.holderName,
  ].join("|");
  const digest = createHash("sha256").update(payloadString).digest("hex").slice(0, 16).toUpperCase();
  const grouped = digest.match(/.{1,4}/g)?.join("-") ?? digest;
  return `${DOC_ID_VERSION.toUpperCase()}-${grouped}`;
}

/**
 * @description Validates doc id for shared utility behavior.
 * @param payload - Input payload required to validate input data.
 * @param docId - Input doc id required to validate input data.
 * @returns True when the check passes; otherwise false.
 */
export function validateDocId(payload: DocIdPayload, docId: string): boolean {
  return normalizeDocId(buildDocId(payload)) === normalizeDocId(docId);
}

/**
 * @description Generates fake doc id for shared utility behavior.
 * @returns Returns the computed result for this routine.
 */
export function generateFakeDocId(): string {
  const buf = randomBytes(8).toString("hex").toUpperCase();
  const grouped = buf.match(/.{1,4}/g)?.join("-") ?? buf;
  return `${DOC_ID_VERSION.toUpperCase()}-${grouped}`;
}

/**
 * @description Handles doc id for shared utility behavior.
 * @param id - Input id required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeDocId(id: string): string {
  return id.replace(/[^a-z0-9]/gi, "").toUpperCase();
}
