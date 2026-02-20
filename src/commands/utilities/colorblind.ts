/**
 * @file src/commands/utilities/colorblind.ts
 * @description Implements the colorblind command flow, including interaction parsing, validation, and persistence for TF-A game accessibility settings.
 */
import {
  ApplicationCommandOptionType,
  CacheType,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import UserGamePreferenceModel from "../../base/schemas/UserGamePreference";
import logger from "../../utils/logger";

export default class ColorBlindCommand extends Command {
  /**
   * @description Initializes ColorBlindCommand with dependencies required for command processing.
   * @param client - Input client required to run this routine.
   */
  constructor(client: CustomClient) {
    super(client, {
      name: "colorblind",
      description: "Enable or disable colorblind-friendly colors for game boards.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ViewChannel,
      dm_permission: false,
      cooldown: 3,
      options: [
        {
          name: "enabled",
          description: "True to enable colorblind mode; false to disable it.",
          type: ApplicationCommandOptionType.Boolean,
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
  public async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    const enabled = interaction.options.getBoolean("enabled", false);

    if (enabled === null) {
      try {
        const preference = await UserGamePreferenceModel.findOne({ discordId: interaction.user.id })
          .select({ colorBlindMode: 1 })
          .lean();
        const state = preference?.colorBlindMode ? "enabled" : "disabled";
        await interaction.reply({
          content: `Colorblind mode is currently **${state}** for your game boards.`,
          ephemeral: true,
          allowedMentions: { parse: [] },
        });
      } catch (err) {
        logger.error("[ColorBlindCommand] Failed to load colorblind mode", err);
        await interaction.reply({
          content: "Failed to load your colorblind mode setting. Please try again.",
          ephemeral: true,
        });
      }
      return;
    }

    try {
      await UserGamePreferenceModel.updateOne(
        { discordId: interaction.user.id },
        { $set: { colorBlindMode: enabled } },
        { upsert: true },
      ).exec();
    } catch (err) {
      logger.error("[ColorBlindCommand] Failed to save colorblind mode", err);
      await interaction.reply({
        content: "Failed to save your colorblind mode setting. Please try again.",
        ephemeral: true,
      });
      return;
    }

    await interaction.reply({
      content: `Colorblind mode is now **${enabled ? "enabled" : "disabled"}** for your game boards.`,
      ephemeral: true,
      allowedMentions: { parse: [] },
    });
  }
}
