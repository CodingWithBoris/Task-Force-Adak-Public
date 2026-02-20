/**
 * @file src/utils/eid/eidProfiles.ts
 * @description Provides reusable eid profiles utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { CacheType, ChatInputCommandInteraction } from "discord.js";
import EidProfileModel, { IEidPersonaData, IEidProfile, IEidProfileData } from "../../base/schemas/EidProfile";
import logger from "../logger";
import { EidRecordPayload, RealEidKind } from "./eidTypes";
import { buildMessagePayload } from "../messages";

type StoredEidInfo = NonNullable<IEidProfileData["lastEid"]>;

/**
 * @description Checks whether profile data meets expected conditions for shared utility behavior.
 * @param data - Input data required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
function hasProfileData(data?: IEidProfileData | null): data is IEidProfileData {
  return !!(data && data.firstName && data.lastName && data.photoUrl);
}

/**
 * @description Handles persona for shared utility behavior.
 * @param value - Input value required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function normalizePersona(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.$]/g, "")
    .toLowerCase();
}

/**
 * @description Builds persona name for shared utility behavior.
 * @param firstName - Input first name required to build the required output.
 * @param lastName - Input last name required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildPersonaName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim();
}

/**
 * @description Retrieves persona map for shared utility behavior.
 * @param profile - Input profile required to retrieve the required data.
 * @param kind - Input kind required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getPersonaMap(
  profile: IEidProfile,
  kind: RealEidKind
): Map<string, IEidPersonaData> | Record<string, IEidPersonaData> | undefined {
  return profile.personas?.[kind] as
    | Map<string, IEidPersonaData>
    | Record<string, IEidPersonaData>
    | undefined;
}

/**
 * @description Retrieves persona names for kind for shared utility behavior.
 * @param profile - Input profile required to retrieve the required data.
 * @param kind - Input kind required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getPersonaNamesForKind(profile: IEidProfile, kind: RealEidKind): string[] {
  const map = getPersonaMap(profile, kind);
  if (map instanceof Map) {
    return Array.from(map.values())
      .filter((entry) => hasProfileData(entry))
      .map((entry) => entry.persona)
      .filter(Boolean);
  }
  if (map && typeof map === "object") {
    return Object.values(map)
      .filter((entry) => hasProfileData(entry))
      .map((entry) => entry.persona)
      .filter(Boolean);
  }
  const legacy = profile.profiles?.[kind];
  if (hasProfileData(legacy)) return [buildPersonaName(legacy.firstName, legacy.lastName)];
  if (hasProfileData(profile as unknown as IEidProfileData)) {
    return [buildPersonaName(profile.firstName!, profile.lastName!)];
  }
  return [];
}

/**
 * @description Retrieves persona data for kind for shared utility behavior.
 * @param profile - Input profile required to retrieve the required data.
 * @param kind - Input kind required to retrieve the required data.
 * @param persona - Input persona required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getPersonaDataForKind(
  profile: IEidProfile,
  kind: RealEidKind,
  persona: string
): IEidPersonaData | null {
  const key = normalizePersona(persona);
  const map = getPersonaMap(profile, kind);
  if (map instanceof Map) {
    const entry = map.get(key);
    if (entry && hasProfileData(entry)) return entry;
  } else if (map && typeof map === "object") {
    const entry = (map as Record<string, IEidPersonaData>)[key];
    if (entry && hasProfileData(entry)) return entry;
  }

  const legacy = profile.profiles?.[kind];
  if (hasProfileData(legacy)) {
    const legacyName = buildPersonaName(legacy.firstName, legacy.lastName);
    if (normalizePersona(legacyName) === key) {
      return { ...legacy, persona: legacyName };
    }
  }
  if (hasProfileData(profile as unknown as IEidProfileData)) {
    const legacyName = buildPersonaName(profile.firstName!, profile.lastName!);
    if (normalizePersona(legacyName) === key) {
      return {
        firstName: profile.firstName!,
        lastName: profile.lastName!,
        photoUrl: profile.photoUrl!,
        lastEid: profile.lastEid ?? undefined,
        persona: legacyName,
      };
    }
  }

  return null;
}

/**
 * @description Retrieves profile data for kind for shared utility behavior.
 * @param profile - Input profile required to retrieve the required data.
 * @param kind - Input kind required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getProfileDataForKind(profile: IEidProfile, kind: RealEidKind): IEidProfileData | null {
  const names = getPersonaNamesForKind(profile, kind);
  if (names.length > 0) {
    const entry = getPersonaDataForKind(profile, kind, names[0]);
    if (entry) return entry;
  }
  const byKind = profile.profiles?.[kind];
  if (hasProfileData(byKind)) return byKind;
  if (hasProfileData(profile as unknown as IEidProfileData)) {
    // Legacy single-profile fallback
    return {
      firstName: profile.firstName!,
      lastName: profile.lastName!,
      photoUrl: profile.photoUrl!,
      lastEid: profile.lastEid ?? undefined,
    };
  }
  return null;
}

/**
 * @description Retrieves last eid for kind for shared utility behavior.
 * @param profile - Input profile required to retrieve the required data.
 * @param kind - Input kind required to retrieve the required data.
 * @param persona - Input persona required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getLastEidForKind(
  profile: IEidProfile,
  kind: RealEidKind,
  persona?: string
): StoredEidInfo | null {
  if (persona) {
    const entry = getPersonaDataForKind(profile, kind, persona);
    if (entry?.lastEid) return entry.lastEid;
  }
  const byKind = profile.profiles?.[kind]?.lastEid;
  if (byKind) return byKind;
  if (profile.lastEid) return profile.lastEid;
  return null;
}

/**
 * @description Retrieves eid profile for shared utility behavior.
 * @param userId - Input user id required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
export async function getEidProfile(userId: string): Promise<IEidProfile | null> {
  return EidProfileModel.findOne({ userId }).exec();
}

/**
 * @description Handles eid persona for shared utility behavior.
 * @param interaction - Input interaction required to run this routine.
 * @param kind - Input kind required to run this routine.
 * @param persona - Input persona required to run this routine.
 * @returns Resolves when the routine has finished.
 */
export async function requireEidPersona(
  interaction: ChatInputCommandInteraction<CacheType>,
  kind: RealEidKind,
  persona: string
): Promise<{ profile: IEidProfile; data: IEidPersonaData; personaKey: string; personaName: string } | null> {
  const profile = await getEidProfile(interaction.user.id);
  if (!profile) {
    const message = "Set up your EID profile first with `/setup`.";
    const payload = buildMessagePayload({
      tone: "warning",
      title: "Profile Required",
      body: message,
    });
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ ...payload, ephemeral: true });
    } else {
      await interaction.reply({ ...payload, ephemeral: true });
    }
    return null;
  }

  const personaName = persona.trim();
  const personaKey = normalizePersona(personaName);
  const profileData = getPersonaDataForKind(profile, kind, personaName);
  if (!profileData) {
    const existing = getPersonaNamesForKind(profile, kind);
    const suffix = existing.length ? ` Available personas: ${existing.join(", ")}` : "";
    const message = `Set up your ${kind.toUpperCase()} EID profile first with \`/setup ${kind === "civi" ? "civilian" : kind}\`.${suffix}`;
    const payload = buildMessagePayload({
      tone: "warning",
      title: "Profile Required",
      body: message,
    });
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ ...payload, ephemeral: true });
    } else {
      await interaction.reply({ ...payload, ephemeral: true });
    }
    return null;
  }

  return { profile, data: profileData, personaKey, personaName: profileData.persona ?? personaName };
}

/**
 * @description Handles eid record for shared utility behavior.
 * @param userId - Input user id required to run this routine.
 * @param data - Input data required to run this routine.
 * @param personaKey - Input persona key required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function saveEidRecord(
  userId: string,
  data: EidRecordPayload,
  personaKey?: string
): Promise<void> {
  const lastEidPayload: StoredEidInfo = {
    number: data.eidNumber,
    kind: data.kind,
    companyName: data.companyName,
    paygrade: data.paygrade,
    rankLabel: data.rankLabel,
    expiresAt: new Date(data.expires),
    holderName: data.holderName,
  };

  const kindPath = `profiles.${data.kind}.lastEid`;
  const personaPath = personaKey ? `personas.${data.kind}.${personaKey}.lastEid` : null;

  const updated = await EidProfileModel.findOneAndUpdate(
    { userId },
    {
      $set: {
        [kindPath]: lastEidPayload,
        ...(personaPath ? { [personaPath]: lastEidPayload } : {}),
        lastEid: lastEidPayload,
      },
    },
    { new: true }
  ).exec();

  if (!updated) {
    logger.warn(`[EID] Unable to save EID record; profile not found for ${userId}.`);
  }
}
