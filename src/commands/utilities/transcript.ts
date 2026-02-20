/**
 * @file src/commands/utilities/transcript.ts
 * @description Implements the transcript command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { ApplicationCommandOptionType, CacheType, ChatInputCommandInteraction, PermissionFlagsBits } from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";

export default class TranscriptCommand extends Command {
    /**
 * @description Initializes TranscriptCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "transcript",
      description: "Start or stop a live voice transcript in your current VC.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageGuild,
      dm_permission: false,
      cooldown: 3,
      options: [
        {
          name: "start",
          description: "Start listening in your current voice channel and build a transcript.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "language",
              description: "STT language code (e.g., en-US, en-GB, fr-FR).",
              type: ApplicationCommandOptionType.String,
              required: false,
            },
          ],
        },
        {
          name: "stop",
          description: "Stop the active transcript and download/post it.",
          type: ApplicationCommandOptionType.Subcommand,
          options: [
            {
              name: "format",
              description: "Export format.",
              type: ApplicationCommandOptionType.String,
              required: false,
              choices: [
                { name: "Text (.txt)", value: "txt" },
                { name: "Markdown (.md)", value: "md" },
              ],
            },
            {
              name: "post_to_channel",
              description: "Also post the transcript file in this text channel.",
              type: ApplicationCommandOptionType.Boolean,
              required: false,
            },
          ],
        },
      ],
    });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
public async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    await interaction.reply({
      content: "Use `/transcript start` to begin or `/transcript stop` to finish and export the transcript.",
      ephemeral: true,
    });
  }
}
