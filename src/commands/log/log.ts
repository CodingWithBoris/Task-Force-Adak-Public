// src/commands/log/log.ts
import {
  ChatInputCommandInteraction,
  ApplicationCommandOptionType,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import IConfig from "../../base/interfaces/IConfig";

export function getAllowedLogRoleIds(config: IConfig): string[] {
  // Pull from config to keep log permissions centralized.
  const ids = config.logRoleIds ?? [];
  return [...new Set(ids.filter(Boolean))];
}

export default class LogCommand extends Command {
  constructor(client: CustomClient) {
    super(client, {
      name: "log",
      description: "Main logging command with multiple subcommands",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageRoles,
      dm_permission: false,
      cooldown: 3,
      // Here we define our subcommands; for now we create one for events.
      options: [
        {
          name: "events",
          description: "Log an event",
          type: ApplicationCommandOptionType.Subcommand,
          // You may add subcommand-specific options here if desired.
          options: [
            {
              name: "event",
              description: "Name of the event",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },
        {
          name: "meeting",
          description: "Log a meeting",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "event",
              description: "Name of the event",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },
        {
          name: "operation",
          description: "Log a operation",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "event",
              description: "Name of the event",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },
        {
          name: "training",
          description: "Log a training",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "event",
              description: "Name of the event",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },

        // You can easily add more subcommands here:
        // {
        //     name: "meet",
        //     description: "Log a meet event",
        //     type: ApplicationCommandOptionType.Subcommand,
        //     options: [...]
        // }
      ],
    });
  }
}
