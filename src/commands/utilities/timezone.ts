/**
 * @file src/commands/utilities/timezone.ts
 * @description Implements the timezone command flow, including interaction parsing, validation, and persistence for TF-A users.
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
import RosterEntryModel from "../../base/schemas/RosterEntry";
import UserTimezoneModel from "../../base/schemas/UserTimezone";
import logger from "../../utils/logger";
import { normalizeTimezoneLabel, parseTimezoneOffset } from "../../utils/timezone";

/**
 * @description Formats utc offset for command processing.
 * @param offsetMinutes - Input offset minutes required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatUtcOffset(offsetMinutes: number): string {
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absolute = Math.abs(offsetMinutes);
  const hours = Math.floor(absolute / 60)
    .toString()
    .padStart(2, "0");
  const minutes = (absolute % 60).toString().padStart(2, "0");
  return `UTC${sign}${hours}:${minutes}`;
}

export default class TimezoneCommand extends Command {
  /**
   * @description Initializes TimezoneCommand with dependencies required for command processing.
   * @param client - Input client required to run this routine.
   */
  constructor(client: CustomClient) {
    super(client, {
      name: "timezone",
      description: "Set your timezone used by event scheduling and related tools.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ViewChannel,
      dm_permission: false,
      cooldown: 3,
      options: [
        {
          name: "timezone",
          description:
            "Examples: EST, UTC-5, GMT+1, Europe/Berlin, America/New_York",
          type: ApplicationCommandOptionType.String,
          required: true,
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
    const input = interaction.options.getString("timezone", true).trim();
    const timezone = normalizeTimezoneLabel(input);
    const timezoneOffsetMinutes = timezone ? parseTimezoneOffset(timezone) : null;

    if (!timezone || timezoneOffsetMinutes === null) {
      await interaction.reply({
        content:
          "Invalid timezone. Use EST/PST/CST/CET, GMT+1/GMT-6/UTC+1/UTC-6, or IANA zones like Europe/Berlin or America/New_York.",
        ephemeral: true,
      });
      return;
    }

    const now = new Date();

    try {
      await Promise.all([
        UserTimezoneModel.updateOne(
          { discordId: interaction.user.id },
          {
            $set: {
              timezone,
              timezoneOffsetMinutes,
            },
          },
          { upsert: true },
        ).exec(),
        RosterEntryModel.updateOne(
          { discordId: interaction.user.id },
          {
            $set: {
              timezone,
              timezoneOffsetMinutes,
              timezoneUpdatedAt: now,
            },
          },
        ).exec(),
      ]);
    } catch (err) {
      logger.error("[TimezoneCommand] Failed to save timezone", err);
      await interaction.reply({
        content: "Failed to save your timezone. Please try again.",
        ephemeral: true,
      });
      return;
    }

    await interaction.reply({
      content: `Timezone saved as **${timezone}** (${formatUtcOffset(timezoneOffsetMinutes)}).`,
      ephemeral: true,
      allowedMentions: { parse: [] },
    });
  }
}
