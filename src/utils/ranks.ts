/**
 * @file src/utils/ranks.ts
 * @description Provides reusable ranks utilities that centralize shared helper behavior used throughout TF-A features.
 */
const RANK_CANONICAL: Record<
  string,
  {
    canonical: string;
    display: string;
    storageKey?: string;
  }
> = {
  PIT: { canonical: "PIT", display: "PIT" },
  PVT: { canonical: "PVT", display: "PVT" },
  PV2: { canonical: "PV2", display: "PV2" },
  PFC: { canonical: "PFC", display: "PFC" },
  SPC: { canonical: "SPC", display: "SPC" },
  WO1: { canonical: "WO1", display: "WO1" },
  CW2: { canonical: "CW2", display: "CW2" },
  CW3: { canonical: "CW3", display: "CW3" },
  CW4: { canonical: "CW4", display: "CW4" },
  CW5: { canonical: "CW5", display: "CW5" },
  OCDT: { canonical: "O. Cdt.", display: "O. Cdt.", storageKey: "O_Cdt" },
  CPL: { canonical: "CPL", display: "CPL" },
  SGT: { canonical: "SGT", display: "SGT" },
  SSG: { canonical: "SSG", display: "SSG" },
  SFC: { canonical: "SFC", display: "SFC" },
  MSG: { canonical: "MSG", display: "MSG" },
  "1SG": { canonical: "1SG", display: "1SG" },
  SGM: { canonical: "SGM", display: "SGM" },
  CSM: { canonical: "CSM", display: "CSM" },
  "2LT": { canonical: "2LT", display: "2LT" },
  LT: { canonical: "LT", display: "LT" },
  CPT: { canonical: "CPT", display: "CPT" },
  MAJ: { canonical: "MAJ", display: "MAJ" },
  LTC: { canonical: "LTC", display: "LTC" },
};

const RANK_ALIASES: Record<string, string> = {
  E0: "PIT",
  E1: "PVT",
  E2: "PV2",
  E3: "PFC",
  E4: "SPC",
  PV1: "PVT",
  W1: "WO1",
  WO1: "WO1",
  WO01: "WO1",
  CW01: "WO1",
  W2: "CW2",
  W3: "CW3",
  W4: "CW4",
  W5: "CW5",
  OCDT: "OCDT",
};

/**
 * @description Handles rank token for shared utility behavior.
 * @param rank - Input rank required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeRankToken(rank?: string): string {
  return (rank ?? "").replace(/[^a-z0-9]/gi, "").toUpperCase();
}

/**
 * @description Resolves rank for shared utility behavior.
 * @param rank - Input rank required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolveRank(rank: string): { canonical: string; display: string; storageKey: string } {
  const token = normalizeRankToken(rank);
  const mapped = RANK_ALIASES[token] ?? token;
  const info = RANK_CANONICAL[mapped];
  if (info) {
    return {
      canonical: info.canonical,
      display: info.display,
      storageKey: info.storageKey ?? info.canonical,
    };
  }

  const fallback = (rank ?? "").trim();
  return {
    canonical: fallback,
    display: fallback,
    storageKey: fallback.replace(/\./g, "_"),
  };
}

/**
 * @description Handles rank for shared utility behavior.
 * @param rank - Input rank required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function canonicalizeRank(rank?: string): string {
  return resolveRank(rank ?? "").canonical;
}

/**
 * @description Formats rank for display for shared utility behavior.
 * @param rank - Input rank required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
export function formatRankForDisplay(rank?: string): string {
  return resolveRank(rank ?? "").display;
}

/**
 * @description Handles key for rank for shared utility behavior.
 * @param rank - Input rank required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function storageKeyForRank(rank?: string): string {
  return resolveRank(rank ?? "").storageKey;
}

/**
 * @description Handles promotion date map for shared utility behavior.
 * @param raw - Input raw required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function normalizePromotionDateMap(
  raw: Map<string, Date> | Record<string, Date> | undefined | null
): Map<string, Date> {
  const result = new Map<string, Date>();
  if (!raw) return result;

    /**
 * @description Adds entry for shared utility behavior.
 * @param key - Input key required to add new entries.
 * @param value - Input value required to add new entries.
 * @returns Returns the computed result for this routine.
 */
const addEntry = (key: string, value: Date | string | undefined) => {
    if (!value) return;
    const normalizedKey = storageKeyForRank(key);
    if (!normalizedKey) return;
    const dateVal = value instanceof Date ? value : new Date(value);
    if (!Number.isNaN(dateVal.getTime())) {
      result.set(normalizedKey, dateVal);
    }
  };

  if (raw instanceof Map) {
    for (const [k, v] of raw.entries()) {
      addEntry(k, v);
    }
  } else if (typeof raw === "object") {
    for (const [k, v] of Object.entries(raw)) {
      addEntry(k, v);
    }
  }

  return result;
}
