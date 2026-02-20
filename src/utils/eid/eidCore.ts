/**
 * @file src/utils/eid/eidCore.ts
 * @description Provides reusable eid core utilities that centralize shared helper behavior used throughout TF-A features.
 */
import path from "path";
import { CacheType, ChatInputCommandInteraction, GuildMember } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import IConfig from "../../base/interfaces/IConfig";
import {
  CreateEidOptions,
  EidAttachmentResult,
  EidKind,
  EidPreviewOptions,
  EidPreviewResult,
  RealEidKind,
  EID_LABELS,
} from "./eidTypes";
import { addMonths, formatDate } from "./eidDates";
import { buildDocId, generateFakeDocId } from "./eidDocId";
import { formatPaygrade, resolveRankIconSlug } from "./eidRanks";
import { renderCard, renderCardBuffer } from "./eidRender";

/**
 * @description Creates eid attachment for shared utility behavior.
 * @param interaction - Input interaction required to create the required output.
 * @param opts - Input opts required to create the required output.
 * @returns Resolves when the routine has finished.
 */
export async function createEidAttachment(
  interaction: ChatInputCommandInteraction<CacheType>,
  opts: CreateEidOptions
): Promise<EidAttachmentResult> {
  const client = interaction.client as CustomClient;
  const kind = opts.kind;
  const fakeTarget = opts.spoof;
  const nameInput = opts.nameInput ?? null;
  const rankInput = opts.rankInput ?? null;
  const profile = opts.profile ?? null;
  const overrides = opts.overrides ?? {};

  const holderName =
    overrides.holderName ??
    nameInput ??
    (profile ? `${profile.firstName} ${profile.lastName}` : undefined) ??
    (interaction.member && "displayName" in interaction.member
      ? stripPrefix((interaction.member as any).displayName)
      : interaction.user.globalName || interaction.user.username);

  const guildMember =
    interaction.member && "roles" in interaction.member ? (interaction.member as GuildMember) : null;
  const companyName =
    overrides.companyName ?? (guildMember ? findCompany(guildMember, client.config) : "Unknown");
  const rankInfo = guildMember
    ? findRank(guildMember, client.config)
    : ({} as { rankKey?: string; paygrade?: string });
  const rankKey = rankInfo.rankKey;
  const paygrade = rankInfo.paygrade;
  const rankSource = overrides.rankLabel ?? rankInput ?? rankKey;

  const renderKind: EidKind = kind === "fake" && fakeTarget ? fakeTarget : kind;
  const label =
    kind === "fake" && fakeTarget
      ? `${EID_LABELS[kind]} (${EID_LABELS[fakeTarget]})`
      : EID_LABELS[kind];
  const rankLabel = rankSource ? `${rankSource}` : "N/A";
  const rankIconSlug = resolveRankIconSlug(rankSource);
  const rankIconPath = rankIconSlug
    ? path.join(process.cwd(), "assets", "eid", "ranks", `${rankIconSlug}.png`)
    : undefined;
  const displayPaygrade = overrides.paygrade ?? formatPaygrade(rankSource) ?? paygrade ?? "N/A";
  const expires = opts.expiresOverride ?? formatDate(addMonths(new Date(), 6));
  const fileKind = kind === "fake" && fakeTarget ? `fake-${fakeTarget}` : kind;

  const normalizedKind: RealEidKind = renderKind === "fake" ? "civi" : renderKind;
  const docId =
    kind === "fake"
      ? generateFakeDocId()
      : buildDocId({
          kind: normalizedKind,
          companyName,
          paygrade: displayPaygrade,
          expires,
          rankLabel: rankLabel !== "N/A" ? rankLabel : rankKey ?? "N/A",
          holderName,
        });

  const avatarOverride =
    overrides.avatarUrl === null
      ? undefined
      : overrides.avatarUrl ?? profile?.photoUrl ?? undefined;

  const attachment = await renderCard(normalizedKind, {
    fileKind,
    label,
    holderName,
    companyName,
    rankLabel: rankLabel !== "N/A" ? rankLabel : rankKey ?? "N/A",
    rankIconPath,
    paygrade: displayPaygrade,
    eidNumber: docId,
    expires,
    userId: interaction.user.id,
    avatarUrl: avatarOverride,
    civilianFields: opts.civilianFields,
  });

  return {
    attachment,
    label,
    eidNumber: docId,
    expires,
    holderName,
    companyName,
    paygrade: displayPaygrade,
    rankLabel: rankLabel !== "N/A" ? rankLabel : rankKey ?? "N/A",
    kind: normalizedKind,
    avatarUrl: avatarOverride ?? null,
  };
}

/**
 * @description Handles prefix for shared utility behavior.
 * @param name - Input name required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function stripPrefix(name: string): string {
  const withoutBracket = name.replace(/^\[[^\]]+\]\s*/g, "").trim();
  const pipeIndex = withoutBracket.indexOf("|");
  if (pipeIndex !== -1) {
    const remainder = withoutBracket
      .split("|")
      .slice(1)
      .join("|")
      .trim();
    if (remainder) return remainder;
  }
  return withoutBracket.replace(/^(?:[A-Z]{1,4}(?:[-\s]?\d{1,2})?)\s+/i, "").trim();
}

/**
 * @description Handles company for shared utility behavior.
 * @param member - Input member required to run this routine.
 * @param config - Input config required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function findCompany(member: GuildMember, config: IConfig): string {
  const raw = (config.companies ?? config.Companies ?? {}) as Record<string, string | string[]>;

  for (const [name, roleValue] of Object.entries(raw)) {
    const roleIds = (Array.isArray(roleValue) ? roleValue : [roleValue])
      .map((id) => id?.trim())
      .filter((id): id is string => Boolean(id));

    if (roleIds.some((id) => member.roles.cache.has(id))) {
      return name;
    }
  }

  return "Unknown";
}

/**
 * @description Handles rank for shared utility behavior.
 * @param member - Input member required to run this routine.
 * @param config - Input config required to run this routine.
 * @returns Returns the computed result for this routine.
 */
export function findRank(member: GuildMember, config: IConfig): { rankKey?: string; paygrade?: string } {
  const rankMapping = config.rankRoles ?? config.RankSystem ?? {};
  for (const [key, roleId] of Object.entries(rankMapping)) {
    if (member.roles.cache.has(roleId)) {
      return { rankKey: key, paygrade: formatPaygrade(key) };
    }
  }
  return {};
}

/**
 * @description Renders eid preview for shared utility behavior.
 * @param opts - Input opts required to render output content.
 * @returns Resolves when the routine has finished.
 */
export async function renderEidPreview(opts: EidPreviewOptions): Promise<EidPreviewResult> {
  const kind = opts.kind;
  const fakeTarget = opts.spoof;
  const holderName = opts.holderName?.trim() || "Preview User";
  const companyName = opts.companyName?.trim() || "Unknown";
  const rankSource = opts.rank?.trim();
  const rankLabel = rankSource && rankSource.length > 0 ? rankSource : "N/A";
  const rankIconSlug = resolveRankIconSlug(rankSource);
  const rankIconPath = rankIconSlug
    ? path.join(process.cwd(), "assets", "eid", "ranks", `${rankIconSlug}.png`)
    : undefined;
  const displayPaygrade = opts.paygrade ?? formatPaygrade(rankSource) ?? "N/A";
  const expires = opts.expires ?? formatDate(addMonths(new Date(), 6));
  const renderKind: EidKind = kind === "fake" && fakeTarget ? fakeTarget : kind;
  const label =
    kind === "fake" && fakeTarget
      ? `${EID_LABELS[kind]} (${EID_LABELS[fakeTarget]})`
      : EID_LABELS[kind];
  const fileKind = opts.fileSlug ?? (kind === "fake" && fakeTarget ? `fake-${fakeTarget}` : kind);
  const normalizedKind: RealEidKind = renderKind === "fake" ? "civi" : renderKind;
  const userId = opts.userId ?? "preview";
  const avatarOverride = opts.avatarUrl === null ? undefined : opts.avatarUrl ?? undefined;

  const eidNumber =
    kind === "fake"
      ? generateFakeDocId()
      : buildDocId({
          kind: normalizedKind,
          companyName,
          paygrade: displayPaygrade,
          expires,
          rankLabel: rankLabel !== "N/A" ? rankLabel : "N/A",
          holderName,
        });

  const { buffer, fileName } = await renderCardBuffer(normalizedKind, {
    fileKind,
    label,
    holderName,
    companyName,
    rankLabel: rankLabel !== "N/A" ? rankLabel : "N/A",
    rankIconPath,
    paygrade: displayPaygrade,
    eidNumber,
    expires,
    userId,
    avatarUrl: avatarOverride,
  });

  return {
    buffer,
    fileName,
    label,
    eidNumber,
    expires,
    holderName,
    companyName,
    paygrade: displayPaygrade,
    rankLabel: rankLabel !== "N/A" ? rankLabel : "N/A",
    kind: normalizedKind,
    avatarUrl: avatarOverride ?? null,
  };
}
