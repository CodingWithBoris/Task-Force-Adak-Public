/**
 * @file src/utils/eid/eidTypes.ts
 * @description Provides reusable eid types utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { ApplicationCommandOptionChoiceData, ApplicationCommandOptionType, AttachmentBuilder } from "discord.js";
import { IEidPersonaData, IEidProfileData } from "../../base/schemas/EidProfile";

export type EidKind = "fake" | "hunter" | "civi" | "opfor" | "military";
export type RealEidKind = Exclude<EidKind, "fake">;
export type EidSpoofTarget = Exclude<EidKind, "fake">;

type EidOverrides = {
  holderName?: string;
  companyName?: string;
  rankLabel?: string;
  paygrade?: string;
  avatarUrl?: string | null;
};

export type CivilianFields = {
  nationality: string;
  name: string;
  surname: string;
  sex: string;
  dateOfBirth: string;
  placeOfBirth: string;
  issuedOn: string;
  expiresOn: string;
  number: string;
};

export type CreateEidOptions = {
  kind: EidKind;
  spoof?: EidSpoofTarget;
  nameInput?: string | null;
  rankInput?: string | null;
  profile?: IEidProfileData | IEidPersonaData | null;
  expiresOverride?: string;
  overrides?: EidOverrides;
  civilianFields?: CivilianFields;
};

export type EidAttachmentResult = {
  attachment: AttachmentBuilder;
  label: string;
  eidNumber: string;
  expires: string;
  holderName: string;
  companyName: string;
  paygrade: string;
  rankLabel: string;
  kind: RealEidKind;
  avatarUrl?: string | null;
};

export type EidPreviewOptions = {
  kind: EidKind;
  spoof?: EidSpoofTarget;
  holderName?: string;
  companyName?: string;
  rank?: string;
  paygrade?: string;
  expires?: string;
  avatarUrl?: string | null;
  userId?: string;
  fileSlug?: string;
};

export type EidPreviewResult = {
  buffer: Buffer;
  fileName: string;
  label: string;
  eidNumber: string;
  expires: string;
  holderName: string;
  companyName: string;
  paygrade: string;
  rankLabel: string;
  kind: RealEidKind;
  avatarUrl?: string | null;
};

export type EidRecordPayload = {
  eidNumber: string;
  kind: RealEidKind;
  companyName: string;
  paygrade: string;
  rankLabel: string;
  expires: string;
  holderName: string;
};

export type DocIdPayload = {
  kind: RealEidKind;
  companyName: string;
  paygrade: string;
  expires: string;
  rankLabel: string;
  holderName: string;
};

export const EID_LABELS: Record<EidKind, string> = {
  fake: "Fake EID",
  hunter: "Hunter License",
  civi: "Civilian EID",
  opfor: "OPFOR EID",
  military: "Military EID",
};

export const FAKE_TARGET_CHOICES: Array<ApplicationCommandOptionChoiceData<string>> = [
  { name: "Military EID", value: "military" },
  { name: "Civilian EID", value: "civi" },
  { name: "Hunter License", value: "hunter" },
  { name: "OPFOR EID", value: "opfor" },
];

export const NAME_OPTION = {
  name: "name",
  description: "Display name on the card (defaults to your server nickname)",
  type: ApplicationCommandOptionType.String,
  required: false,
};

export const PERSONA_OPTION = {
  name: "persona",
  description: "Persona to use (first + last name from /setup)",
  type: ApplicationCommandOptionType.String,
  required: true,
  autocomplete: true,
};

export const RANK_OPTION = {
  name: "rank",
  description: "Optional rank/role to print on the card",
  type: ApplicationCommandOptionType.String,
  required: false,
};

export const FAKE_AS_OPTION = {
  name: "spoof",
  description: "Which ID to imitate with this fake document",
  type: ApplicationCommandOptionType.String,
  required: true,
  choices: FAKE_TARGET_CHOICES,
};
