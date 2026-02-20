/**
 * @file src/commands/department/department.ts
 * @description Implements the department command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ApplicationCommandOptionType,
  AutocompleteInteraction,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import {
  buildDepartmentChoices,
  buildSubDepartmentChoices,
  DEPARTMENT_RANK_CHOICES,
} from "../../utils/departmentConfig";

export default class DepartmentCommand extends Command {
    /**
 * @description Initializes DepartmentCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "department",
      description: "Manage department memberships and ranks.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageRoles,
      dm_permission: false,
      cooldown: 5,
      options: [
        {
          name: "add",
          description: "Add a member to a department or sub-department.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "user",
              description: "Member to assign",
              type: ApplicationCommandOptionType.User,
              required: true,
            },
            {
              name: "department",
              description: "Which department to assign",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: buildDepartmentChoices(client.config),
            },
            {
              name: "rank",
              description: "Rank to assign within the department/sub-department",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: DEPARTMENT_RANK_CHOICES,
            },
            {
              name: "sub_department",
              description: "Which sub-department (if applicable)",
              type: ApplicationCommandOptionType.String,
              required: false,
              autocomplete: true,
            },
          ],
        },
        {
          name: "promote",
          description: "Promote a member within a department/sub-department.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "user",
              description: "Member to promote",
              type: ApplicationCommandOptionType.User,
              required: true,
            },
            {
              name: "department",
              description: "Which department to update",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: buildDepartmentChoices(client.config),
            },
            {
              name: "sub_department",
              description: "Which sub-department (if applicable)",
              type: ApplicationCommandOptionType.String,
              required: false,
              autocomplete: true,
            },
          ],
        },
        {
          name: "demote",
          description: "Demote a member within a department/sub-department.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "user",
              description: "Member to demote",
              type: ApplicationCommandOptionType.User,
              required: true,
            },
            {
              name: "department",
              description: "Which department to update",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: buildDepartmentChoices(client.config),
            },
            {
              name: "sub_department",
              description: "Which sub-department (if applicable)",
              type: ApplicationCommandOptionType.String,
              required: false,
              autocomplete: true,
            },
          ],
        },
      ],
    });
  }

    /**
 * @description Handles complete for command processing.
 * @param interaction - Input interaction required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
public async AutoComplete(interaction: AutocompleteInteraction): Promise<void> {
    const focused = interaction.options.getFocused(true);
    if (focused.name !== "sub_department") {
      return;
    }

    const departmentLabel = interaction.options.getString("department");
    const choices = buildSubDepartmentChoices(this.client.config, departmentLabel);
    const filtered = choices
      .filter((choice) => choice.name.toLowerCase().includes(focused.value.toLowerCase()))
      .slice(0, 25);
    await interaction.respond(filtered);
  }
}
