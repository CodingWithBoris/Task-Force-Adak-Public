/**
 * @file src/interactions/modals/application/processors.ts
 * @description Defines interaction handling for processors, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { GuildMember, ModalSubmitInteraction } from "discord.js";
import CustomClient from "../../../base/classes/CustomClient";
import RosterEntryModel from "../../../base/schemas/RosterEntry";
import { fetchRobloxProfile, fetchRobloxUserId } from "../../../utils/roblox";
import {
  FIELD_IDS,
  getApplicationKindFromModal,
} from "./constants";
import {
  EnlistmentReviewContext,
  AlliedReviewContext,
  GuestReviewContext,
  sendReviewPanel,
} from "./reviewPanel";
import {
  formatBlock,
  isValidRobloxUsername,
  sanitizeUsername,
  stripPrefix,
  stripRankToken,
} from "./helpers";
import { canonicalizeRank, storageKeyForRank } from "../../../utils/ranks";
import { DEFAULT_PLATOON_NAME } from "../../../utils/unitConfig";
import logger from "../../../utils/logger";
import { buildMessagePayload } from "../../../utils/messages";
import { normalizeTimezoneLabel, parseTimezoneOffset } from "../../../utils/timezone";
import UserTimezoneModel from "../../../base/schemas/UserTimezone";

/**
 * @description Processes application modal for interaction handling.
 * @param client - Input client required to process incoming data.
 * @param interaction - Input interaction required to process incoming data.
 * @returns Resolves when the routine has finished.
 */
export async function processApplicationModal(client: CustomClient, interaction: ModalSubmitInteraction) {
  const kind = getApplicationKindFromModal(interaction);
  if (!kind) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Unknown Application",
        body: "Unknown application type.",
      }),
      ephemeral: true,
    });
    return;
  }

  switch (kind) {
    case "allied":
      await processAlliedApplication(client, interaction);
      break;
    case "guest":
      await processGuestApplication(client, interaction);
      break;
    default:
      await processEnlistmentApplication(client, interaction);
  }
}

/**
 * @description Processes enlistment application for interaction handling.
 * @param client - Input client required to process incoming data.
 * @param interaction - Input interaction required to process incoming data.
 * @returns Resolves when the routine has finished.
 */
async function processEnlistmentApplication(client: CustomClient, interaction: ModalSubmitInteraction) {
  const fields = interaction.fields;
  const robloxUsername = sanitizeUsername(fields.getTextInputValue(FIELD_IDS.username));
  let timezoneRaw = "";
  try {
    timezoneRaw = fields.getTextInputValue(FIELD_IDS.timezone).trim();
  } catch {
    timezoneRaw = "";
  }
  const ageRaw = fields.getTextInputValue(FIELD_IDS.age).trim();
  const stars = fields.getTextInputValue(FIELD_IDS.stars)?.trim() || "";
  const experience = fields.getTextInputValue(FIELD_IDS.experience)?.trim() || "";
  const validationIssues: string[] = [];

  if (!isValidRobloxUsername(robloxUsername)) {
    validationIssues.push("Invalid Roblox username format.");
  }

  const ageMatch = ageRaw.match(/\b(\d{1,3})\b/);
  const age = ageMatch ? Number(ageMatch[1]) : NaN;
  let timezone = normalizeTimezoneLabel(timezoneRaw);
  let timezoneOffsetMinutes = timezone ? parseTimezoneOffset(timezone) : null;

  if (!timezone) {
    const existing = await RosterEntryModel.findOne({ discordId: interaction.user.id })
      .select({ timezone: 1, timezoneOffsetMinutes: 1 })
      .lean();
    if (existing?.timezone) {
      timezone = existing.timezone;
      timezoneOffsetMinutes =
        typeof existing.timezoneOffsetMinutes === "number"
          ? existing.timezoneOffsetMinutes
          : parseTimezoneOffset(existing.timezone);
    }
  }

  if (!Number.isInteger(age) || age < 13 || age > 100) {
    validationIssues.push("Age provided is out of allowed range (must be 13+).");
  }

  if (!timezone || timezoneOffsetMinutes === null) {
    validationIssues.push(
      "Timezone missing or invalid. Use EST/PST/CST/CET, GMT+1/UTC-6, or IANA zones like Europe/Berlin or America/New_York.",
    );
  }

  await interaction.deferReply({ ephemeral: true });

  const cfg = client.config;

  let member: GuildMember;
  try {
    member = await interaction.guild!.members.fetch(interaction.user.id);
  } catch {
    await interaction.editReply(
      buildMessagePayload({
        tone: "error",
        title: "Member Not Found",
        body: "Could not fetch your guild membership. Please rejoin the server and try again.",
      }),
    );
    return;
  }

  try {
    let robloxUserId: number | null = null;
    try {
      robloxUserId = await fetchRobloxUserId(robloxUsername);
    } catch (err: any) {
      validationIssues.push(`Roblox lookup failed: ${err.message ?? err}`);
    }

    let robloxProfile;
    try {
      const profileId = robloxUserId ?? 0;
      robloxProfile = await fetchRobloxProfile(profileId);
    } catch {
      robloxProfile = { id: robloxUserId ?? 0, name: robloxUsername, displayName: robloxUsername };
      validationIssues.push("Roblox profile fetch failed; using placeholder data.");
    }

    if (validationIssues.length === 0 && robloxUserId) {
      await Promise.all([
        assignEnlistmentRoles(member, cfg),
        ensureRosterEntry(
          member,
          robloxProfile.displayName || robloxUsername,
          robloxUserId.toString(),
          timezone,
          timezoneOffsetMinutes,
        ),
        updateNickname(member),
      ]);
      if (timezone && typeof timezoneOffsetMinutes === "number") {
        await UserTimezoneModel.updateOne(
          { discordId: member.id },
          {
            $set: {
              timezone,
              timezoneOffsetMinutes,
            },
          },
          { upsert: true },
        ).exec();
      }
    }

    const review: EnlistmentReviewContext = {
      kind: "enlist",
      age,
      timezone,
      stars,
      experience,
      robloxUsername,
      robloxProfile,
      validationIssues: validationIssues.length ? validationIssues : undefined,
    };

    await sendReviewPanel(client, member, review);

    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Application Received",
        body: "Application received! You'll be notified once command reviews it.",
      }),
    );
  } catch (err) {
    logger.error("[ApplicationModal] Failed to process enlistment", err);
    await interaction.editReply(
      buildMessagePayload({
        tone: "error",
        title: "Application Failed",
        body: "Something went wrong while processing your application. Please try again later or contact staff.",
      }),
    );
  }
}

/**
 * @description Processes allied application for interaction handling.
 * @param client - Input client required to process incoming data.
 * @param interaction - Input interaction required to process incoming data.
 * @returns Resolves when the routine has finished.
 */
async function processAlliedApplication(client: CustomClient, interaction: ModalSubmitInteraction) {
  const fields = interaction.fields;
  const robloxUsername = sanitizeUsername(fields.getTextInputValue(FIELD_IDS.username));
  const factionName = fields.getTextInputValue(FIELD_IDS.factionName)?.trim();
  const factionRole = fields.getTextInputValue(FIELD_IDS.factionRole)?.trim();
  const notes = fields.getTextInputValue(FIELD_IDS.alliedNotes)?.trim() || "";
  const validationIssues: string[] = [];

  if (!isValidRobloxUsername(robloxUsername)) {
    validationIssues.push("Invalid Roblox username format.");
  }
  if (!factionName) {
    validationIssues.push("Faction name missing.");
  }
  if (!factionRole) {
    validationIssues.push("Faction role missing.");
  }

  await interaction.deferReply({ ephemeral: true });

  let member: GuildMember;
  try {
    member = await interaction.guild!.members.fetch(interaction.user.id);
  } catch {
    await interaction.editReply(
      buildMessagePayload({
        tone: "error",
        title: "Member Not Found",
        body: "Could not fetch your guild membership. Please rejoin the server and try again.",
      }),
    );
    return;
  }

  try {
    let robloxUserId: number | null = null;
    try {
      robloxUserId = await fetchRobloxUserId(robloxUsername);
    } catch (err: any) {
      validationIssues.push(`Roblox lookup failed: ${err.message ?? err}`);
    }
    let robloxProfile;
    try {
      const profileId = robloxUserId ?? 0;
      robloxProfile = await fetchRobloxProfile(profileId);
    } catch {
      robloxProfile = { id: robloxUserId ?? 0, name: robloxUsername, displayName: robloxUsername };
      validationIssues.push("Roblox profile fetch failed; using placeholder data.");
    }

    const review: AlliedReviewContext = {
      kind: "allied",
      factionName,
      factionRole,
      notes,
      robloxUsername,
      robloxProfile,
      validationIssues: validationIssues.length ? validationIssues : undefined,
    };

    await sendReviewPanel(client, member, review);

    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Request Received",
        body: "Alliance/affiliate request received! Staff will review it shortly.",
      }),
    );
  } catch (err) {
    logger.error("[ApplicationModal] Failed to process allied application", err);
    await interaction.editReply(
      buildMessagePayload({
        tone: "error",
        title: "Application Failed",
        body: "Something went wrong while processing your application. Please try again later or contact staff.",
      }),
    );
  }
}

/**
 * @description Processes guest application for interaction handling.
 * @param client - Input client required to process incoming data.
 * @param interaction - Input interaction required to process incoming data.
 * @returns Resolves when the routine has finished.
 */
async function processGuestApplication(client: CustomClient, interaction: ModalSubmitInteraction) {
  const fields = interaction.fields;
  const robloxUsername = sanitizeUsername(fields.getTextInputValue(FIELD_IDS.username));
  const reason = fields.getTextInputValue(FIELD_IDS.guestReason)?.trim();
  const validationIssues: string[] = [];

  if (!isValidRobloxUsername(robloxUsername)) {
    validationIssues.push("Invalid Roblox username format.");
  }

  if (!reason) {
    validationIssues.push("Guest reason missing.");
  }

  await interaction.deferReply({ ephemeral: true });

  let member: GuildMember;
  try {
    member = await interaction.guild!.members.fetch(interaction.user.id);
  } catch {
    await interaction.editReply(
      buildMessagePayload({
        tone: "error",
        title: "Member Not Found",
        body: "Could not fetch your guild membership. Please rejoin the server and try again.",
      }),
    );
    return;
  }

  try {
    let robloxUserId: number | null = null;
    try {
      robloxUserId = await fetchRobloxUserId(robloxUsername);
    } catch (err: any) {
      validationIssues.push(`Roblox lookup failed: ${err.message ?? err}`);
    }

    let robloxProfile;
    try {
      const profileId = robloxUserId ?? 0;
      robloxProfile = await fetchRobloxProfile(profileId);
    } catch {
      robloxProfile = { id: robloxUserId ?? 0, name: robloxUsername, displayName: robloxUsername };
      validationIssues.push("Roblox profile fetch failed; using placeholder data.");
    }

    const review: GuestReviewContext = {
      kind: "guest",
      robloxUsername,
      guestReason: reason,
      robloxProfile,
      validationIssues: validationIssues.length ? validationIssues : undefined,
    };

    await sendReviewPanel(client, member, review);

    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Request Received",
        body: "Guest request received! Staff will review it shortly.",
      }),
    );
  } catch (err) {
    logger.error("[ApplicationModal] Failed to process guest application", err);
    await interaction.editReply(
      buildMessagePayload({
        tone: "error",
        title: "Application Failed",
        body: "Something went wrong while processing your application. Please try again later or contact staff.",
      }),
    );
  }
}

/**
 * @description Handles enlistment roles for interaction handling.
 * @param member - Input member required to run this routine.
 * @param cfg - Input cfg required to run this routine.
 * @returns Resolves when the routine has finished.
 */
async function assignEnlistmentRoles(member: GuildMember, cfg: CustomClient["config"]) {
  const rolesToAdd = new Set<string>();
  if (cfg.MemberRoleId) rolesToAdd.add(cfg.MemberRoleId);
  if (cfg.Reserves) rolesToAdd.add(cfg.Reserves);
  if (cfg.RankGenre?.Enlisted) rolesToAdd.add(cfg.RankGenre.Enlisted);
  const rankMapping = cfg.rankRoles ?? cfg.RankSystem ?? {};
  const rankRole = rankMapping["PIT"];
  if (rankRole) rolesToAdd.add(rankRole);
  const separators = [
    cfg.RanksSeperator,
    cfg.CompanySeperator,
    cfg.TrainingSeperator,
    cfg.MiscellaneousSeperator,
    cfg.FactionSeperator,
    cfg.ClassesSeperator,
    cfg.classRoles.Rifleman
  ];
  for (const sep of separators) {
    if (sep) rolesToAdd.add(sep);
  }

  for (const roleId of rolesToAdd) {
    if (!member.roles.cache.has(roleId)) {
      await member.roles.add(roleId, "TF-A enlistment");
    }
  }

  if (cfg.UnverifiedRoleId && member.roles.cache.has(cfg.UnverifiedRoleId)) {
    await member.roles.remove(cfg.UnverifiedRoleId, "TF-A enlistment");
  }
}

/**
 * @description Ensures roster entry for interaction handling.
 * @param member - Input member required to enforce required conditions.
 * @param robloxDisplayName - Input roblox display name required to enforce required conditions.
 * @param robloxId - Input roblox id required to enforce required conditions.
 * @param timezone - Input timezone required to enforce required conditions.
 * @param timezoneOffsetMinutes - Input timezone offset minutes required to enforce required conditions.
 * @returns Resolves when the routine has finished.
 */
async function ensureRosterEntry(
  member: GuildMember,
  robloxDisplayName: string,
  robloxId: string,
  timezone?: string,
  timezoneOffsetMinutes?: number | null,
) {
  const now = new Date();
  const cleanName =
    stripPrefix(member.displayName || member.user.displayName || member.user.username) || robloxDisplayName;
  const baseRank = canonicalizeRank("PIT");
  const promoKey = storageKeyForRank(baseRank) || baseRank;
  const baseData = {
    displayName: cleanName,
    discordTag: member.user.tag,
    discordId: member.id,
    robloxId,
    company: "Spades",
    platoon: DEFAULT_PLATOON_NAME,
    rank: baseRank,
    role: "Member",
    class: "Rifleman",
    canBePromoted: true,
    lastSeen: now,
    timezone: timezone ?? undefined,
    timezoneOffsetMinutes: typeof timezoneOffsetMinutes === "number" ? timezoneOffsetMinutes : undefined,
    timezoneUpdatedAt: timezone ? now : undefined,
  };

  const existing = await RosterEntryModel.findOne({ discordId: member.id });
  if (existing) {
    existing.displayName = baseData.displayName;
    existing.discordTag = baseData.discordTag;
    existing.company = baseData.company;
    existing.platoon = baseData.platoon;
    existing.rank = baseData.rank;
    existing.role = baseData.role;
    existing.class = baseData.class;
    existing.canBePromoted = true;
    existing.lastSeen = now;
    existing.notes = "";
    if (timezone) {
      existing.timezone = timezone;
      if (typeof timezoneOffsetMinutes === "number") {
        existing.timezoneOffsetMinutes = timezoneOffsetMinutes;
      }
      existing.timezoneUpdatedAt = now;
    }
    if (!existing.promotionDates) {
      existing.promotionDates = new Map();
    }
    if (!existing.promotionDates.get(promoKey)) {
      existing.promotionDates.set(promoKey, now);
    }
    existing.robloxId = robloxId;
    await existing.save();
    return;
  }

  await RosterEntryModel.create({
    ...baseData,
    promotionDates: new Map([[promoKey, now]]),
  });
}

/**
 * @description Updates nickname for interaction handling.
 * @param member - Input member required to update existing data.
 * @returns Resolves when the routine has finished.
 */
async function updateNickname(member: GuildMember) {
  const clean = stripPrefix(member.displayName || member.user.displayName || member.user.username);
  if (!clean || clean === member.displayName) {
    return;
  }
  try {
    await member.setNickname(clean, "TF-A enlistment (remove prefix)");
  } catch (err) {
    logger.warn("[ApplicationModal] Unable to update nickname", err);
  }
}
