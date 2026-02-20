/**
 * @file src/commands/training/training.ts
 * @description Implements the training command flow, including interaction parsing, permission checks, option metadata, and subcommand routing for TF-A operations.
 */
import { ApplicationCommandOptionType, PermissionFlagsBits } from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";

export default class TrainingCommand extends Command {
    /**
 * @description Initializes TrainingCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "training",
      description: "Training investigation management.",
      category: Category.Moderation,
      default_member_permissions: PermissionFlagsBits.ViewChannel,
      dm_permission: false,
      cooldown: 5,
      options: [
        {
          name: "request",
          description: "Submit a training investigation request.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "title",
              description: "Document title",
              type: ApplicationCommandOptionType.String,
              required: true,
            },
          ],
        },
      ],
    });
  }
}
