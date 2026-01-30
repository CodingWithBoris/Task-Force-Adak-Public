import { CacheType, ChatInputCommandInteraction } from "discord.js";
import EidProfileModel, { IEidPersonaData, IEidProfile, IEidProfileData } from "../../base/schemas/EidProfile";
import logger from "../logger";
import { EidRecordPayload, RealEidKind } from "./eidTypes";
import { buildFeedbackPayload } from "../feedback";

type StoredEidInfo = NonNullable<IEidProfileData["lastEid"]>;

function hasProfileData(data?: IEidProfileData | null): data is IEidProfileData {
  return !!(data && data.firstName && data.lastName && data.photoUrl);
}

export function normalizePersona(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.$]/g, "")
    .toLowerCase();
}

export function buildPersonaName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim();
}

function getPersonaMap(
  profile: IEidProfile,
  kind: RealEidKind
): Map<string, IEidPersonaData> | Record<string, IEidPersonaData> | undefined {
  return profile.personas?.[kind] as
    | Map<string, IEidPersonaData>
    | Record<string, IEidPersonaData>
    | undefined;
}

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

export async function getEidProfile(userId: string): Promise<IEidProfile | null> {
  return EidProfileModel.findOne({ userId }).exec();
}

export async function requireEidPersona(
  interaction: ChatInputCommandInteraction<CacheType>,
  kind: RealEidKind,
  persona: string
): Promise<{ profile: IEidProfile; data: IEidPersonaData; personaKey: string; personaName: string } | null> {
  const profile = await getEidProfile(interaction.user.id);
  if (!profile) {
    const message = "Set up your EID profile first with `/setup`.";
    const payload = buildFeedbackPayload({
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
    const payload = buildFeedbackPayload({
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
