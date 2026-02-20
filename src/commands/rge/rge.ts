/**
 * @file src/commands/rge/rge.ts
 * @description Implements the rge command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { ApplicationCommandOptionType, PermissionFlagsBits } from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";

export default class RgeCommand extends Command {
    /**
 * @description Initializes RgeCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "rge",
      description: "Request RGE map builds and track status.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ViewChannel,
      dm_permission: false,
      cooldown: 5,
      options: [
        {
          name: "request",
          description: "Request a new RGE map or asset build.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "title",
              description: "Project title",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "description",
              description: "Project description",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "needs",
              description: "Required needs for the project",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
            {
              name: "wants",
              description: "Nice-to-have wants for the project",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },
      ],
    });
  }
}
