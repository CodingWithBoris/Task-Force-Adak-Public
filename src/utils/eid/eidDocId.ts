import { createHash, randomBytes } from "crypto";
import { DocIdPayload } from "./eidTypes";

const DOC_ID_VERSION = "v1";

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

export function validateDocId(payload: DocIdPayload, docId: string): boolean {
  return normalizeDocId(buildDocId(payload)) === normalizeDocId(docId);
}

export function generateFakeDocId(): string {
  const buf = randomBytes(8).toString("hex").toUpperCase();
  const grouped = buf.match(/.{1,4}/g)?.join("-") ?? buf;
  return `${DOC_ID_VERSION.toUpperCase()}-${grouped}`;
}

function normalizeDocId(id: string): string {
  return id.replace(/[^a-z0-9]/gi, "").toUpperCase();
}
