/**
 * @file src/commands/database/promotions/demote.ts
 * @description Implements the demote command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
// src/commands/demote.ts
import {
  ChatInputCommandInteraction,
  CacheType,
  GuildMember,
  ApplicationCommandOptionType,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../../base/classes/Command";
import CustomClient from "../../../base/classes/CustomClient";
import Category from "../../../base/enums/Category";
import PromotionService from "../../../base/services/promoteservice";
import RosterEntryModel from "../../../base/schemas/RosterEntry";

export default class DemoteCommand extends Command {
    /**
 * @description Initializes DemoteCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "demote",
      description: "Demote a single member by one rank step",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageRoles,
      dm_permission: false,
      cooldown: 0,
      options: [
        {
          name: "user",
          type: ApplicationCommandOptionType.User,
          description: "The member to demote",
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
          description: "Optional notes about the demotion",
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
    if (!interaction.guild) {
      return interaction.reply({
        content: "This command can only be used in a server.",
        ephemeral: true,
      });
    }

    const issuer = interaction.guild.members.cache.get(interaction.user.id) as GuildMember;
    if (!issuer) {
      return interaction.reply({
        content: "Could not retrieve your member data.",
        ephemeral: true,
      });
    }

    const member = interaction.options.getMember("user") as GuildMember;
    const chosenPrevious =
      interaction.options.getString("previous_rank", false) ?? undefined;
    const notes = interaction.options.getString("notes", false) ?? undefined;

    try {
      // block if actively promoLocked
      const entry = await RosterEntryModel.findOne({ discordId: member.id });
      if (entry?.promoLockedUntil && entry.promoLockedUntil > new Date()) {
        return interaction.reply({
          content: `❌ Cannot demote ${member.user.tag}: locked until ${entry.promoLockedUntil
            .toISOString()
            .slice(0, 10)}`,
          ephemeral: true,
        });
      }

      const service = new PromotionService(this.client);
      const { previous, next } = await service.demoteSingle(
        member,
        chosenPrevious,
        notes
      );

      // Reply as code block
      const out = 
        `✅ ${member.user.tag} demoted from **${previous}** to **${next}**.\n` +
        "```" +
        `Name: <@${member.user.id}>\n` +
        `Rank: ${previous} -> ${next}\n` +
        `notes: ${notes ?? "None"}` +
        "```";

      await interaction.reply({ content: out, ephemeral: true });
    } catch (err: any) {
      await interaction.reply({
        content: `❌ ${err.message}`,
        ephemeral: true,
      });
    }
  }
}
