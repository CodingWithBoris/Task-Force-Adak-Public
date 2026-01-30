// src/commands/database/rolecommands/putintoreserve.ts
import {
  ApplicationCommandOptionType,
  CacheType,
  ChatInputCommandInteraction,
  GuildMember,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../../base/classes/Command";
import CustomClient from "../../../base/classes/CustomClient";
import Category from "../../../base/enums/Category";
import RosterEntryModel from "../../../base/schemas/RosterEntry";
import { DEFAULT_PLATOON_NAME } from "../../../utils/unitConfig";
import logger from "../../../utils/logger";
import { buildFeedbackPayload } from "../../../utils/feedback";

export default class PutIntoReserve extends Command {
  constructor(client: CustomClient) {
    super(client, {
      name: "putinreserve",
      description: "Move a user into the reserve component",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageRoles,
      dm_permission: false,
      cooldown: 0,
      options: [
        {
          name: "user",
          type: ApplicationCommandOptionType.User,
          description: "The member you want to send to reserves",
          required: true,
        },
      ],
    });
  }

  public async Execute(interaction: ChatInputCommandInteraction<CacheType>) {
    if (!interaction.guild) {
      return interaction.reply({
        content: "This command can only be run inside a server.",
        ephemeral: true,
      });
    }

    await interaction.deferReply({ ephemeral: true });

    const targetUser = interaction.options.getUser("user", true);
    let targetMember: GuildMember;
    try {
      targetMember = await interaction.guild.members.fetch(targetUser.id);
    } catch {
      return interaction.editReply({
        content: `Could not fetch <@${targetUser.id}>.`,
      });
    }

    const reserveRoleId =
      this.client.config.companies?.Reserves ??
      this.client.config.Companies?.Reserves ??
      this.client.config.roleRoles?.Reserve ??
      this.client.config.Reserves;
    if (!reserveRoleId) {
      return interaction.editReply({
        content: "Reserve role is not configured.",
      });
    }

    try {
      await targetMember.roles.add(reserveRoleId);
    } catch (err) {
      logger.error(`Failed to add reserve role to ${targetMember.user.tag}`, err);
      return interaction.editReply({
        content: "Unable to assign the reserve role.",
      });
    }

    try {
      const entry = await RosterEntryModel.findOne({
        discordId: targetMember.id,
      }).exec();

      if (entry) {
        entry.role = "Reserve";
        entry.company = "Reserves";
        entry.platoon = DEFAULT_PLATOON_NAME;
        await entry.save();
      } else {
        logger.warn(
          `No roster entry found for discordId ${targetMember.id} when putting into reserve.`,
        );
      }
    } catch (dbErr) {
      logger.error(`Failed to update database for ${targetMember.user.tag}`, dbErr);
    }

    return interaction.editReply(
      buildFeedbackPayload({
        tone: "success",
        title: "User Put Into Reserve",
        body: `${targetMember.user.tag} has been placed into **Reserve**.`,
      }),
    );
  }
}
