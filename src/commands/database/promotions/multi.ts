/**
 * @file src/commands/database/promotions/multi.ts
 * @description Implements the multi command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ChatInputCommandInteraction,
  CacheType,
  ApplicationCommandOptionType,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../../base/classes/Command";
import CustomClient from "../../../base/classes/CustomClient";
import Category from "../../../base/enums/Category";

export default class MultiCommand extends Command {
    /**
 * @description Initializes MultiCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "multi",
      description: "Batch-promote or batch-demote multiple members",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageRoles,
      dm_permission: false,
      cooldown: 10,
      options: [
        {
          name: "promote",
          type: ApplicationCommandOptionType.Subcommand,
          description: "Promote multiple members",
          options: [
            {
              name: "users",
              type: ApplicationCommandOptionType.String,
              description:
                "Comma-separated list of user IDs or mentions (e.g. 123,456 or @a,@b)",
              required: true,
            },
            {
              name: "next_rank",
              type: ApplicationCommandOptionType.String,
              description: "Next rank if multiple promotion paths exist",
              required: false,
            },
            {
              name: "notes",
              type: ApplicationCommandOptionType.String,
              description: "Optional notes about each promotion",
              required: false,
            },
            {
              name: "skip_cooldown",
              type: ApplicationCommandOptionType.Boolean,
              description: "Bypass the 7-day cooldown rule",
              required: false,
            },
          ],
        },
        {
          name: "verbal",
          type: ApplicationCommandOptionType.Subcommand,
          description: "Issue a verbal warning to multiple users",
          options: [
            {
              name: "users",
              type: ApplicationCommandOptionType.String,
              description:
                "Comma-separated list of user IDs or mentions (e.g. 123,456 or @a,@b)",
              required: true,
            },
            {
              name: "type",
              description: "Warning category",
              type: ApplicationCommandOptionType.String,
              required: true,
              choices: [
                { name: "Server Rules", value: "server" },
                { name: "Event Rules", value: "event" },
                { name: "Officer Duties", value: "officer" },
              ],
            },
            {
              name: "reason",
              type: ApplicationCommandOptionType.String,
              description: "Reason for the verbal warning.",
              required: true,
              autocomplete: true,
            },
            {
              name: "details",
              type: ApplicationCommandOptionType.String,
              description: "Details or proof (optional).",
              required: false,
            },
          ],
        },
        {
          name: "demote",
          type: ApplicationCommandOptionType.Subcommand,
          description: "Demote multiple members",
          options: [
            {
              name: "users",
              type: ApplicationCommandOptionType.String,
              description: "Comma-separated list of user IDs or mentions",
              required: true,
            },
            {
              name: "previous_rank",
              type: ApplicationCommandOptionType.String,
              description: "Previous rank if multiple demotion paths exist",
              required: false,
            },
            {
              name: "notes",
              type: ApplicationCommandOptionType.String,
              description: "Optional notes about each demotion",
              required: false,
            },
            {
              name: "skip_cooldown",
              type: ApplicationCommandOptionType.Boolean,
              description: "Bypass the 7-day cooldown rule",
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
 * @returns Resolves when the routine has finished.
 */
public async Execute(interaction: ChatInputCommandInteraction<CacheType>) {
    const sub = interaction.options.getSubcommand();
    // dispatch to your SubCommand classes, assumed registered under client.subCommands
    const handler = (this.client as CustomClient).subCommands.get(
      `multi.${sub}`
    );
    if (!handler) {
      return interaction.reply({
        content: `Unknown subcommand: ${sub}`,
        ephemeral: true,
      });
    }
    // let the subcommand handle everything
    return handler.Execute(interaction);
  }

    /**
 * @description Handles complete for command processing.
 * @param interaction - Input interaction required to run this routine.
 * @returns Resolves when the routine has finished.
 */
public async AutoComplete(interaction: import("discord.js").AutocompleteInteraction) {
    const sub = interaction.options.getSubcommand(false);
    if (sub !== "verbal") {
      await interaction.respond([]);
      return;
    }
    const { normalizeWarningType, respondReasonAutocomplete } = await import("../../../utils/moderationReasons");
    const typeRaw = interaction.options.getString("type");
    const type = normalizeWarningType(typeRaw);
    await respondReasonAutocomplete(interaction, type);
  }
}
