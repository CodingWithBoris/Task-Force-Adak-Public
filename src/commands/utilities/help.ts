/**
 * @file src/commands/utilities/help.ts
 * @description Implements the help command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { ApplicationCommandOptionType, CacheType, ChatInputCommandInteraction } from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import { buildHelpPage, createHelpSession } from "../../utils/helpUtils";

export default class HelpCommand extends Command {
    /**
 * @description Initializes HelpCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "help",
      description: "Show a list of bot commands and how to use them.",
      category: Category.Utilities,
      default_member_permissions: 0 as unknown as bigint,
      dm_permission: false,
      cooldown: 3,
      options: [
        {
          name: "category",
          description: "Filter commands by category.",
          type: ApplicationCommandOptionType.String,
          required: false,
          choices: [
            { name: "All", value: "All" },
            { name: "Utilities", value: "Utilities" },
            { name: "Moderation", value: "Moderation" },
          ],
        },
        {
          name: "search",
          description: "Filter commands by name or description.",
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
    const client = this.client as CustomClient;
    const category = interaction.options.getString("category") ?? undefined;
    const search = interaction.options.getString("search") ?? undefined;
    const filters = { category, query: search };
    const sessionId = createHelpSession(interaction.user.id, filters);
    const { embed, components } = buildHelpPage(
      client,
      0,
      interaction.user.id,
      sessionId,
      filters
    );

    await interaction.reply({
      embeds: [embed],
      components,
      ephemeral: true,
    });
  }
}
