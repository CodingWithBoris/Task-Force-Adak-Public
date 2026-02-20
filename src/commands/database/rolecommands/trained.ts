/**
 * @file src/commands/database/rolecommands/trained.ts
 * @description Implements the trained command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ApplicationCommandOptionType,
  CacheType,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../../base/classes/Command";
import CustomClient from "../../../base/classes/CustomClient";
import Category from "../../../base/enums/Category";
import { buildTrainingRoleChoices, resolveTrainingRoleId } from "../../../utils/trainingRoles";
import logger from "../../../utils/logger";

export default class TrainedCommand extends Command {
    /**
 * @description Initializes TrainedCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "trained",
      description: "Assign a training role to a member.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageRoles,
      dm_permission: false,
      cooldown: 3,
      options: [
        {
          name: "user",
          type: ApplicationCommandOptionType.User,
          description: "Member to mark trained",
          required: true,
        },
        {
          name: "training",
          type: ApplicationCommandOptionType.String,
          description: "Training role to assign",
          required: true,
          choices: buildTrainingRoleChoices(client.config),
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
        content: "This command can only be used in a server.",
        ephemeral: true,
      });
    }

    await interaction.deferReply({ ephemeral: true });

    const client = this.client as CustomClient;
    const targetUser = interaction.options.getUser("user", true);
    const trainingName = interaction.options.getString("training", true);
    const roleId = resolveTrainingRoleId(client.config, trainingName);

    if (!roleId) {
      return interaction.editReply({
        content: "That training role is not configured. Update config.trainingRoles first.",
      });
    }

    const member = await interaction.guild.members.fetch(targetUser.id);
    if (!member) {
      return interaction.editReply({ content: "Member not found in this server." });
    }

    if (member.roles.cache.has(roleId)) {
      return interaction.editReply({
        content: `${member.user.tag} already has ${trainingName}.`,
      });
    }

    try {
      await member.roles.add(roleId);
    } catch (err) {
      logger.error("[trained] Failed to add training role", err);
      return interaction.editReply({
        content: "Couldn't assign that training role. Check my role permissions and hierarchy.",
      });
    }

    await interaction.editReply({
      content: `Added ${trainingName} to ${member.user.tag}.`,
    });
  }
}
