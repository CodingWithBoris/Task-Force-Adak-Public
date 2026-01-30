// src/commands/passsedbct.ts
import {
  ApplicationCommandOptionType,
  AutocompleteInteraction,
  CacheType,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../../base/classes/Command";
import CustomClient from "../../../base/classes/CustomClient";
import Category from "../../../base/enums/Category";
import RosterEntryModel from "../../../base/schemas/RosterEntry";
import { canonicalizeRank, formatRankForDisplay, storageKeyForRank } from "../../../utils/ranks";
import { resolveCompanyInfo, resolvePlatoonInfo } from "../../../utils/unitConfig";
import logger from "../../../utils/logger";

const DEFAULT_COMPANY = "Spades";
const DEFAULT_PLATOON = "21st Infantry Assault Platoon";

export default class PassedBctCommand extends Command {
  constructor(client: CustomClient) {
    super(client, {
      name: "passedbct",
      description: "Grant initial roles and register a user in the roster database",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageRoles,
      dm_permission: false,
      cooldown: 5,
      options: [
        {
          name: "user",
          type: ApplicationCommandOptionType.User,
          description: "The member to process",
          required: true,
        },
      ],
    });
  }

  public async Execute(interaction: ChatInputCommandInteraction<CacheType>) {
    // 1) Ensure this is run in a guild
    if (!interaction.guild) {
      return interaction.reply({
        content: "Use this in a server.",
        ephemeral: true,
      });
    }

    // 2) Defer the reply to buy time for async work
    await interaction.deferReply({ ephemeral: true });

    try {
      const target = interaction.options.getUser("user", true);
      const cfg = (this.client as CustomClient).config;
      const now = new Date();
      const companyInfo = resolveCompanyInfo(cfg, DEFAULT_COMPANY);
      if (!companyInfo) {
        throw new Error("Company role is not configured. Please update config.json.");
      }
      const platoonInfo = resolvePlatoonInfo(cfg, companyInfo.label, DEFAULT_PLATOON);
      if (!platoonInfo) {
        throw new Error("Platoon role is not configured for the selected company.");
      }

      // 3) Fetch fresh member
      const m = await interaction.guild.members.fetch(target.id);

      // 4) Remove prior temp rank
      const tempRankRole = cfg.UnverifiedRoleId;
      if (tempRankRole && m.roles.cache.has(tempRankRole)) {
        await m.roles.remove(tempRankRole);
      }

      // 5) Assign base roles
      const baseRoles = [cfg.VerifiedRoleId, cfg.MemberRoleId].filter(Boolean) as string[];
      for (const r of baseRoles) {
        if (!m.roles.cache.has(r)) await m.roles.add(r);
      }

      // 6) Remove reserves role if present
      const reservesRoleRaw =
        cfg.companies?.Reserves ??
        cfg.Companies?.Reserves ??
        cfg.roleRoles?.Reserve ??
        cfg.Reserves;
      const reservesRoleIds = Array.isArray(reservesRoleRaw) ? reservesRoleRaw : [reservesRoleRaw].filter(Boolean);
      for (const roleId of reservesRoleIds) {
        if (m.roles.cache.has(roleId)) {
          await m.roles.remove(roleId);
        }
      }

      // 7) Assign company role
      if (!m.roles.cache.has(companyInfo.roleId)) {
        await m.roles.add(companyInfo.roleId);
      }

      // 7b) Assign platoon role
      if (!m.roles.cache.has(platoonInfo.roleId)) {
        await m.roles.add(platoonInfo.roleId);
      }

      // 8) Assign PV2 and remove PVT
      const rankMapping = cfg.rankRoles ?? cfg.RankSystem ?? {};
      const pv2RoleId = rankMapping.PV2;
      const pvtRoleId = rankMapping.PVT;
      if (!pv2RoleId) {
        throw new Error("PV2 role is not configured in config.rankRoles.");
      }
      if (pvtRoleId && m.roles.cache.has(pvtRoleId)) {
        await m.roles.remove(pvtRoleId);
      }
      if (!m.roles.cache.has(pv2RoleId)) {
        await m.roles.add(pv2RoleId);
      }

      const canonicalRank = canonicalizeRank("PV2");
      const promoKey = storageKeyForRank(canonicalRank) || canonicalRank;
      const bctRoleId = cfg.trainingRoles?.["Basic Combat Training"];
      if (!bctRoleId) {
        throw new Error("Basic Combat Training role is not configured in config.trainingRoles.");
      }
      if (!m.roles.cache.has(bctRoleId)) {
        await m.roles.add(bctRoleId);
      }

      // 9) Derive DB fields
      const derive = (map?: Record<string, string | string[]>) => {
        if (!map) return "";
        for (const [name, ids] of Object.entries(map)) {
          const arr = Array.isArray(ids) ? ids : [ids];
          if (arr.some((id) => m.roles.cache.has(id))) return name;
        }
        return "";
      };
      const dbRole = derive(cfg.roleRoles);
      const dbClass = derive(cfg.classRoles);
      const dbCompany = companyInfo.label;
      const dbPlatoon = platoonInfo.name;

      // 10) Create or update roster DB
      let entry = await RosterEntryModel.findOne({ discordId: m.id });
      if (entry) {
        entry.role = dbRole;
        entry.class = dbClass;
        entry.company = dbCompany;
        entry.platoon = dbPlatoon;
        entry.rank = canonicalRank;
        if (!entry.promotionDates.has(promoKey)) {
          entry.promotionDates.set(promoKey, now);
        }
        await entry.save();
      } else {
        entry = await RosterEntryModel.create({
          displayName: m.displayName,
          discordTag: target.tag,
          discordId: m.id,
          rank: canonicalRank,
          role: dbRole,
          class: dbClass,
          company: dbCompany,
          platoon: dbPlatoon,
          canBePromoted: true,
          promotionDates: new Map([[promoKey, now]]),
        });
      }

      // 11) Finalize: edit the deferred reply
      const lines = [
        `Name: ${target.tag}`,
        `Rank: ${formatRankForDisplay(canonicalRank)}`,
        `Company: ${dbCompany}`,
        `Platoon: ${dbPlatoon}`,
        `Role: ${dbRole || "N/A"}`,
        `Class: ${dbClass || "N/A"}`,
      ];
      await interaction.editReply({
        content: "```" + lines.join("\n") + "```",
      });
    } catch (err: any) {
      logger.error("passedbct failed", err);
      // Always edit the original deferred reply
      await interaction.editReply({
        content: `❌ ${err.message}`,
      });
    }
  }

  public async AutoComplete(interaction: AutocompleteInteraction) {
    await interaction.respond([]);
  }
}
