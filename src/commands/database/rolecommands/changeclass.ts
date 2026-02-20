/**
 * @file src/commands/database/rolecommands/changeclass.ts
 * @description Implements the changeclass command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
// src/commands/utilities/ChangeClass.ts
import {
  ChatInputCommandInteraction,
  CacheType,
  GuildMember,
  ApplicationCommandOptionType,
  PermissionFlagsBits,
  ApplicationCommandOptionChoiceData,
} from "discord.js";
import Command from "../../../base/classes/Command";
import CustomClient from "../../../base/classes/CustomClient";
import Category from "../../../base/enums/Category";

// ← ADD this import so you can update the 'class' field in MongoDB
import RosterEntryModel from "../../../base/schemas/RosterEntry";
import logger from "../../../utils/logger";
import { buildMessagePayload } from "../../../utils/messages";

export default class ChangeClass extends Command {
    /**
 * @description Initializes ChangeClass with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "changeclass",
      description:
        "Will change a person's class within the database and within the Discord server",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageRoles,
      dm_permission: false,
      cooldown: 0,
      options: [
        {
          name: "user",
          type: ApplicationCommandOptionType.User,
          description: "The member you want to change",
          required: true,
        },
        {
          name: "class",
          type: ApplicationCommandOptionType.String,
          description: "What class do you want the user to be",
          required: true,
          // Build choices directly from config.classRoles:
          choices: Object.entries(client.config.classRoles).map(
            ([className, roleId]) =>
              ({
                name: className,
                value: roleId,
              } as ApplicationCommandOptionChoiceData)
          ),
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
    // 1) Ensure we’re in a guild
    if (!interaction.guild) {
      return interaction.reply({
        content: "❌ This command can only be run inside a server.",
        ephemeral: true,
      });
    }

    // 2) Defer reply so we can remove/add roles asynchronously
    await interaction.deferReply({ ephemeral: true });

    // 3) Fetch the target member
    const targetUser = interaction.options.getUser("user", true);
    let targetMember: GuildMember;
    try {
      targetMember = await interaction.guild.members.fetch(targetUser.id);
    } catch {
      return interaction.editReply({
        content: `❌ Could not fetch <@${targetUser.id}>.`,
      });
    }

    // 4) Grab the chosen class role‐ID from the slash option
    const newClassRoleId = interaction.options.getString("class", true);

    // 5) Extract all class role‐IDs from config
    const cfg = (this.client as CustomClient).config;
    const allClassRoleIds: string[] = Object.values(cfg.classRoles);

    // 6) Remove any existing class roles from the member
    for (const roleId of allClassRoleIds) {
      if (targetMember.roles.cache.has(roleId)) {
        try {
          await targetMember.roles.remove(roleId);
        } catch (removeErr) {
          logger.warn(
            `Failed to strip class role ${roleId} from ${targetMember.user.tag}`,
            removeErr
          );
        }
      }
    }

    // 7) Add the newly chosen class role
    try {
      await targetMember.roles.add(newClassRoleId);
    } catch (addErr) {
      logger.error(
        `Failed to add class role ${newClassRoleId} to ${targetMember.user.tag}:`,
        addErr
      );
      return interaction.editReply({
        content: `❌ Unable to assign the new class role.`,
      });
    }

    // 8) Update the database: set `class` field to the chosen class name
    //     First, reverse‐lookup to find the class name from roleId
    const chosenClassName = Object.entries(cfg.classRoles).find(
      ([name, id]) => id === newClassRoleId
    )?.[0];

    if (chosenClassName) {
      try {
        const entry = await RosterEntryModel.findOne({
          discordId: targetMember.id,
        }).exec();

        if (entry) {
          entry.class = chosenClassName;
          await entry.save();
        } else {
          logger.warn(
            `No roster entry found for discordId ${targetMember.id} when changing class.`
          );
        }
      } catch (dbErr) {
        logger.error(
          `Failed to update database for ${targetMember.user.tag}:`,
          dbErr
        );
        // We do not return here; we still want to send the embed. But you could choose to
        // reply with an error instead, depending on how critical DB consistency is.
      }
    }

    // 9) Send confirmation feedback
    return interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Class Changed",
        body: `${targetMember.user.tag} is now set to **${chosenClassName}**.`,
      }),
    );
  }
}
