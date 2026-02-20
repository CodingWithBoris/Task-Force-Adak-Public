/**
 * @file src/utils/eid/eidRanks.ts
 * @description Provides reusable eid ranks utilities that centralize shared helper behavior used throughout TF-A features.
 */
const PAYGRADE_MAP: Record<string, string> = {
  PVT: "E-1",
  PRIVATE: "E-1",
  PV2: "E-2",
  PFC: "E-3",
  PRIVATEFIRSTCLASS: "E-3",
  SPC: "E-4",
  SPECIALIST: "E-4",
  CPL: "E-4",
  CORPORAL: "E-4",
  SGT: "E-5",
  SERGEANT: "E-5",
  SSG: "E-6",
  STAFFSERGEANT: "E-6",
  SFC: "E-7",
  SERGEANTFIRSTCLASS: "E-7",
  MSG: "E-8",
  MASTERSERGEANT: "E-8",
  "1SG": "E-8",
  FIRSTSERGEANT: "E-8",
  SGM: "E-9",
  SERGEANTMAJOR: "E-9",
  CSM: "E-9",
  WO1: "W-1",
  WARRANTOFFICER1: "W-1",
  CW2: "W-2",
  CW3: "W-3",
  CW4: "W-4",
  CW5: "W-5",
  "2LT": "O-1",
  SECONDLIEUTENANT: "O-1",
  LT: "O-2",
  FIRSTLIEUTENANT: "O-2",
  CPT: "O-3",
  CAPTAIN: "O-3",
  MAJ: "O-4",
  MAJOR: "O-4",
  LTC: "O-5",
  LIEUTENANTCOLONEL: "O-5",
  OCDT: "O-1",
};

const RANK_ICON_MAP: Record<string, string> = {
  PVT: "private",
  PV2: "private",
  PRIVATE: "private",
  PFC: "private_first_class",
  PRIVATEFIRSTCLASS: "private_first_class",
  SPC: "specialist",
  SPECIALIST: "specialist",
  CPL: "corporal",
  CORPORAL: "corporal",
  SGT: "sergeant",
  SERGEANT: "sergeant",
  SSG: "staff_sergeant",
  STAFFSERGEANT: "staff_sergeant",
  SFC: "sergeant_first_class",
  SERGEANTFIRSTCLASS: "sergeant_first_class",
  MSG: "master_sergeant",
  MASTERSERGEANT: "master_sergeant",
  "1SG": "first_sergeant",
  FIRSTSERGEANT: "first_sergeant",
  SGM: "sergeant_major",
  SERGEANTMAJOR: "sergeant_major",
  CSM: "sergeant_major",
  WO1: "cw1",
  WARRANTOFFICER1: "cw1",
  CW2: "cw2",
  CW3: "cw3",
  CW4: "cw4",
  CW5: "cw5",
  "2LT": "officers_ranks01",
  SECONDLIEUTENANT: "officers_ranks01",
  LT: "officers_ranks02",
  FIRSTLIEUTENANT: "officers_ranks02",
  CPT: "officers_ranks03",
  CAPTAIN: "officers_ranks03",
  MAJ: "officers_ranks04",
  MAJOR: "officers_ranks04",
  LTC: "officers_ranks05",
  LIEUTENANTCOLONEL: "officers_ranks05",
  OCDT: "officers_ranks01",
};

/**
 * @description Handles rank key for shared utility behavior.
 * @param rank - Input rank required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeRankKey(rank?: string): string | undefined {
  if (!rank) return undefined;
  return rank.replace(/[^a-z0-9]/gi, "").toUpperCase() || undefined;
}

/**
 * @description Formats paygrade for shared utility behavior.
 * @param rank - Input rank required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
export function formatPaygrade(rank?: string): string | undefined {
  const key = normalizeRankKey(rank);
  if (!key) return undefined;
  return PAYGRADE_MAP[key];
}

/**
 * @description Resolves rank icon slug for shared utility behavior.
 * @param rank - Input rank required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
export function resolveRankIconSlug(rank?: string): string | undefined {
  const normalized = normalizeRankKey(rank);
  if (!normalized) return undefined;
  if (RANK_ICON_MAP[normalized]) return RANK_ICON_MAP[normalized];
  return rank
    ?.trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}
