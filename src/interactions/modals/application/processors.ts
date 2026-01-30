import { GuildMember, ModalSubmitInteraction } from "discord.js";
import CustomClient from "../../../base/classes/CustomClient";
import RosterEntryModel from "../../../base/schemas/RosterEntry";
import { fetchBloxlinkProfile } from "../../../utils/bloxlink";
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
import { buildFeedbackPayload } from "../../../utils/feedback";

export async function processApplicationModal(client: CustomClient, interaction: ModalSubmitInteraction) {
  const kind = getApplicationKindFromModal(interaction);
  if (!kind) {
    await interaction.reply({
      ...buildFeedbackPayload({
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

async function processEnlistmentApplication(client: CustomClient, interaction: ModalSubmitInteraction) {
  const fields = interaction.fields;
  const robloxUsername = sanitizeUsername(fields.getTextInputValue(FIELD_IDS.username));
  const timezoneRaw = fields.getTextInputValue(FIELD_IDS.timezone).trim();
  const ageRaw = fields.getTextInputValue(FIELD_IDS.age).trim();
  const stars = fields.getTextInputValue(FIELD_IDS.stars)?.trim() || "";
  const experience = fields.getTextInputValue(FIELD_IDS.experience)?.trim() || "";
  const validationIssues: string[] = [];

  if (!isValidRobloxUsername(robloxUsername)) {
    validationIssues.push("Invalid Roblox username format.");
  }

  const ageMatch = ageRaw.match(/\b(\d{1,3})\b/);
  const age = ageMatch ? Number(ageMatch[1]) : NaN;
  const timezone = timezoneRaw.trim();

  if (!Number.isInteger(age) || age < 13 || age > 100) {
    validationIssues.push("Age provided is out of allowed range (must be 13+).");
  }

  if (!timezone) {
    validationIssues.push("Timezone missing or invalid.");
  }

  await interaction.deferReply({ ephemeral: true });

  const cfg = client.config;
  if (!cfg.bloxlinkApiKey) {
    validationIssues.push("Bloxlink integration not configured.");
  }

  let member: GuildMember;
  try {
    member = await interaction.guild!.members.fetch(interaction.user.id);
  } catch {
    await interaction.editReply(
      buildFeedbackPayload({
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

    let bloxlinkProfile = null;
    if (cfg.bloxlinkApiKey) {
      try {
        bloxlinkProfile = await fetchBloxlinkProfile(member.id, cfg.bloxlinkApiKey, cfg.bloxlinkGuildId);
      } catch (err: any) {
        validationIssues.push(`Bloxlink lookup failed: ${err.message ?? err}`);
      }
    }

    if (bloxlinkProfile && robloxUserId && bloxlinkProfile.userId !== robloxUserId) {
      validationIssues.push("Bloxlink account does not match the Roblox username provided.");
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
        ensureRosterEntry(member, robloxProfile.displayName || robloxUsername, robloxUserId.toString()),
        updateNickname(member),
      ]);
    }

    const review: EnlistmentReviewContext = {
      kind: "enlist",
      age,
      timezone,
      stars,
      experience,
      robloxUsername,
      robloxProfile,
      bloxlinkProfile,
      validationIssues: validationIssues.length ? validationIssues : undefined,
    };

    await sendReviewPanel(client, member, review);

    await interaction.editReply(
      buildFeedbackPayload({
        tone: "success",
        title: "Application Received",
        body: "Application received! You'll be notified once command reviews it.",
      }),
    );
  } catch (err) {
    logger.error("[ApplicationModal] Failed to process enlistment", err);
    await interaction.editReply(
      buildFeedbackPayload({
        tone: "error",
        title: "Application Failed",
        body: "Something went wrong while processing your application. Please try again later or contact staff.",
      }),
    );
  }
}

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
      buildFeedbackPayload({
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
      buildFeedbackPayload({
        tone: "success",
        title: "Request Received",
        body: "Alliance/affiliate request received! Staff will review it shortly.",
      }),
    );
  } catch (err) {
    logger.error("[ApplicationModal] Failed to process allied application", err);
    await interaction.editReply(
      buildFeedbackPayload({
        tone: "error",
        title: "Application Failed",
        body: "Something went wrong while processing your application. Please try again later or contact staff.",
      }),
    );
  }
}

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
      buildFeedbackPayload({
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
      buildFeedbackPayload({
        tone: "success",
        title: "Request Received",
        body: "Guest request received! Staff will review it shortly.",
      }),
    );
  } catch (err) {
    logger.error("[ApplicationModal] Failed to process guest application", err);
    await interaction.editReply(
      buildFeedbackPayload({
        tone: "error",
        title: "Application Failed",
        body: "Something went wrong while processing your application. Please try again later or contact staff.",
      }),
    );
  }
}

async function assignEnlistmentRoles(member: GuildMember, cfg: CustomClient["config"]) {
  const rolesToAdd = new Set<string>();
  if (cfg.MemberRoleId) rolesToAdd.add(cfg.MemberRoleId);
  if (cfg.Reserves) rolesToAdd.add(cfg.Reserves);
  if (cfg.RankGenre?.Enlisted) rolesToAdd.add(cfg.RankGenre.Enlisted);
  const rankMapping = cfg.rankRoles ?? cfg.RankSystem ?? {};
  const rankRole = rankMapping["PVT"];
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

async function ensureRosterEntry(member: GuildMember, robloxDisplayName: string, robloxId: string) {
  const now = new Date();
  const cleanName =
    stripPrefix(member.displayName || member.user.displayName || member.user.username) || robloxDisplayName;
  const baseRank = canonicalizeRank("E-1");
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
