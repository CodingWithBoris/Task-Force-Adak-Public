/**
 * @file src/commands/database/rolecommands/addtoroster.ts
 * @description Implements the addtoroster command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ApplicationCommandOptionChoiceData,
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
import {
  DEFAULT_PLATOON_NAME,
  buildPlatoonChoices,
  resolveCompanyInfo,
  resolvePlatoonInfo
} from "../../../utils/unitConfig";
import logger from "../../../utils/logger";
import { buildMessagePayload } from "../../../utils/messages";

const EXTRA_COMPANIES = ["HQ"];

/**
 * @description Handles choices for command processing.
 * @param client - Input client required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function companyChoices(client: CustomClient): ApplicationCommandOptionChoiceData<string>[] {
  const entries = Object.entries(client.config.companies ?? client.config.Companies ?? {});
  const choices = entries
    .filter(([name]) => name.toLowerCase() !== "reserves")
    .map(([name]) => ({ name, value: name }));

  const existing = new Set(choices.map((choice) => choice.value.toLowerCase()));
  for (const extra of EXTRA_COMPANIES) {
    if (!existing.has(extra.toLowerCase())) {
      choices.push({ name: extra, value: extra });
    }
  }

  return choices;
}

export default class AddToRosterCommand extends Command {
    /**
 * @description Initializes AddToRosterCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "addtoroster",
      description: "Create a roster entry for a member without running passedBCT.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageRoles,
      dm_permission: false,
      cooldown: 5,
      options: [
        {
          name: "user",
          description: "Member to create the roster entry for",
          type: ApplicationCommandOptionType.User,
          required: true,
        },
        {
          name: "rank",
          description: "Starting rank to record",
          type: ApplicationCommandOptionType.String,
          required: true,
        },
        {
          name: "company",
          description: "Which company they belong to",
          type: ApplicationCommandOptionType.String,
          required: true,
          choices: (client ? companyChoices(client) : []),
        },
        {
          name: "platoon",
          description: "Which platoon they belong to",
          type: ApplicationCommandOptionType.String,
          required: true,
          autocomplete: true,
        },
        {
          name: "role_label",
          description: "Override the derived role label (optional)",
          type: ApplicationCommandOptionType.String,
          required: false,
        },
        {
          name: "class_label",
          description: "Override the derived class label (optional)",
          type: ApplicationCommandOptionType.String,
          required: false,
        },
      ],
    });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
public async Execute(interaction: ChatInputCommandInteraction<CacheType>) {
    if (!interaction.guild) {
      return interaction.reply({ content: "This command must be used inside the server.", ephemeral: true });
    }

    await interaction.deferReply({ ephemeral: true });

    const target = interaction.options.getUser("user", true);
    const rankInput = interaction.options.getString("rank", true);
    const rank = canonicalizeRank(rankInput);
    const promoKey = storageKeyForRank(rank) || rank;
    const companyName = interaction.options.getString("company", true);
    const platoonName = interaction.options.getString("platoon", true);
    const manualRole = interaction.options.getString("role_label");
    const manualClass = interaction.options.getString("class_label");
    const client = this.client as CustomClient;
    const cfg = client.config;

    try {
      const companyInfo = resolveCompanyInfo(cfg, companyName);
      const isExtraCompany = EXTRA_COMPANIES.some(
        (extra) => extra.toLowerCase() === companyName.toLowerCase()
      );
      if (!companyInfo && !isExtraCompany) {
        return interaction.editReply({ content: "That company is not configured in config.json." });
      }
      const companyLabel = companyInfo?.label ?? companyName;
      const platoonInfo = companyInfo ? resolvePlatoonInfo(cfg, companyInfo.label, platoonName) : null;
      if (companyInfo && !platoonInfo && platoonName !== DEFAULT_PLATOON_NAME) {
        return interaction.editReply({ content: "That platoon is not configured for the selected company." });
      }

      const member = await interaction.guild.members.fetch(target.id);
      const existing = await RosterEntryModel.findOne({ discordId: member.id });
      if (existing) {
        return interaction.editReply({ content: `${target.tag} already has a roster entry.` });
      }

            /**
 * @description Handles logic for command processing.
 * @param map - Input map required to run this routine.
 * @returns Returns the computed result for this routine.
 */
const derive = (map?: Record<string, string | string[]>) => {
        if (!map) return "";
        for (const [label, ids] of Object.entries(map)) {
          const arr = Array.isArray(ids) ? ids : [ids];
          if (arr.some((id) => member.roles.cache.has(id))) {
            return label;
          }
        }
        return "";
      };

      const derivedRole = derive(cfg.roleRoles);
      const derivedClass = derive(cfg.classRoles);
      const roleName = manualRole ?? (derivedRole || "Member");
      const className = manualClass ?? (derivedClass || "Unassigned");
      const now = new Date();

      const resolvedPlatoon = platoonInfo?.name ?? DEFAULT_PLATOON_NAME;

      await RosterEntryModel.create({
        displayName: member.displayName,
        discordTag: target.tag,
        discordId: member.id,
        rank,
        role: roleName,
        class: className,
        company: companyLabel,
        platoon: resolvedPlatoon,
        canBePromoted: true,
        promotionDates: new Map([[promoKey, now]]),
      });

      const body = [
        `Added ${target.tag} to the roster.`,
        `Rank: **${formatRankForDisplay(rank)}**`,
        `Company: **${companyLabel}**`,
        `Platoon: **${resolvedPlatoon}**`,
        `Role: **${roleName}**`,
        `Class: **${className}**`,
      ].join("\n");

      await interaction.editReply(
        buildMessagePayload({
          tone: "success",
          title: "Roster Entry Created",
          body,
        }),
      );
    } catch (err) {
      logger.error("[addtoroster] error", err);
      await interaction.editReply({ content: "Failed to create the roster entry. Check logs for details." });
    }
  }

    /**
 * @description Handles complete for command processing.
 * @param interaction - Input interaction required to run this routine.
 * @returns Resolves when the routine has finished.
 */
public async AutoComplete(interaction: AutocompleteInteraction) {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== "platoon") {
      return;
    }

    const companyName = interaction.options.getString("company");
    if (!companyName) {
      await interaction.respond([]);
      return;
    }
    const choices = buildPlatoonChoices(this.client.config, companyName, true);
    const filtered = choices
      .filter((choice) => choice.name.toLowerCase().includes(focused.value.toLowerCase()))
      .slice(0, 25);

    await interaction.respond(filtered);
  }
}
