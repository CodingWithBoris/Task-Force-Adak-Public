/**
 * @file src/commands/database/rolecommands/putinunit.ts
 * @description Implements the putinunit command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
// src/commands/database/rolecommands/putinunit.ts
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
import {
  buildCompanyChoices,
  buildPlatoonChoices,
  getAllPlatoonRoleIds,
  resolveCompanyInfo,
  resolvePlatoonInfo,
} from "../../../utils/unitConfig";
import logger from "../../../utils/logger";
import { buildMessagePayload } from "../../../utils/messages";

export default class PutInUnitCommand extends Command {
    /**
 * @description Initializes PutInUnitCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "putinunit",
      description: "Move a member into a company platoon",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageRoles,
      dm_permission: false,
      cooldown: 5,
      options: [
        {
          name: "user",
          type: ApplicationCommandOptionType.User,
          description: "The member to move",
          required: true,
        },
        {
          name: "company",
          type: ApplicationCommandOptionType.String,
          description: "Which company to assign",
          required: true,
          choices: buildCompanyChoices(client.config),
        },
        {
          name: "platoon",
          type: ApplicationCommandOptionType.String,
          description: "Which platoon to assign within the company",
          required: true,
          autocomplete: true,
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
      return interaction.reply({
        content: "This command only works in a server.",
        ephemeral: true,
      });
    }

    await interaction.deferReply({ ephemeral: true });

    const client = this.client as CustomClient;
    const target = await interaction.guild.members.fetch(interaction.options.getUser("user", true).id);
    const requestedCompany = interaction.options.getString("company", true);
    const requestedPlatoon = interaction.options.getString("platoon", true);
    const companyInfo = resolveCompanyInfo(client.config, requestedCompany);

    if (!companyInfo) {
      return interaction.editReply({
        content: "That company is not configured. Please update your config first.",
      });
    }

    const platoonInfo = resolvePlatoonInfo(client.config, companyInfo.label, requestedPlatoon);
    if (!platoonInfo) {
      return interaction.editReply({
        content: "That platoon is not configured for the selected company.",
      });
    }

    const allCompanyRoleIds = buildCompanyChoices(client.config).map((choice) => {
      const info = resolveCompanyInfo(client.config, choice.value);
      return info?.roleId ?? "";
    }).filter(Boolean);
    const allPlatoonRoleIds = getAllPlatoonRoleIds(client.config);
    const rolesToRemove = [...allCompanyRoleIds, ...allPlatoonRoleIds].filter((roleId) =>
      target.roles.cache.has(roleId),
    );

    try {
      if (rolesToRemove.length) {
        await target.roles.remove(rolesToRemove);
      }

      await target.roles.add(companyInfo.roleId);
      await target.roles.add(platoonInfo.roleId);
    } catch (err) {
      logger.error("[putinunit] Role update failed", err);
      return interaction.editReply({
        content: "I couldn't update roles. Check my role permissions and hierarchy.",
      });
    }

    const entry = await RosterEntryModel.findOne({ discordId: target.id });
    if (!entry) {
      return interaction.editReply({
        content: `No roster entry found for ${target.user.tag}.`,
      });
    }

    entry.company = companyInfo.label;
    entry.platoon = platoonInfo.name;
    await entry.save();

    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Platoon Updated",
        body: `${target.user.tag} moved to **${companyInfo.label}** - **${platoonInfo.name}**.`,
      }),
    );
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
    const choices = buildPlatoonChoices(this.client.config, companyName);
    const filtered = choices
      .filter((choice) => choice.name.toLowerCase().includes(focused.value.toLowerCase()))
      .slice(0, 25);

    await interaction.respond(filtered);
  }
}
