/**
 * @file src/commands/database/promotions/promounlock.ts
 * @description Implements the promounlock command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
// src/commands/promounlock.ts
import {
  ChatInputCommandInteraction,
  CacheType,
  GuildMember,
  ApplicationCommandOptionType,
  EmbedBuilder,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../../base/classes/Command";
import CustomClient from "../../../base/classes/CustomClient";
import Category from "../../../base/enums/Category";
import RosterEntryModel from "../../../base/schemas/RosterEntry";
import CaseService from "../../../base/services/CaseService";

export default class PromoUnlockCommand extends Command {
    /**
 * @description Initializes PromoUnlockCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "promounlock",
      description: "Force-unlock a member's promotion immediately",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageRoles,
      dm_permission: false,
      cooldown: 5,
      options: [
        {
          name: "user",
          type: ApplicationCommandOptionType.User,
          description: "The member to unlock",
          required: true,
        },
        {
          name: "reason",
          type: ApplicationCommandOptionType.String,
          description: "Optional reason for unlocking",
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
    const reason = interaction.options.getString("reason", false) ?? "No reason provided";

    try {
      const entry = await RosterEntryModel.findOne({ discordId: member.id });
      if (!entry) throw new Error("Roster entry not found.");

      // Always clear lock
      entry.promoLockedUntil = undefined;
      entry.canBePromoted = true;
      await entry.save();

      // Record in cases
      await CaseService.recordInfraction(this.client, {
        guild: interaction.guild,
        targetId: member.id,
        executorId: interaction.user.id,
        rule: "Promotion Unlock",
        note: reason,
      });

      // Compute days since last promotion
      const days = (entry as any).daysSinceLastPromotion as number;

      // Reply in a code block for easy copy/paste
      const lines = [
        `User: ${member.user.tag}`,
        `Unlocked by: ${interaction.user.tag}`,
        `Days since last promotion: ${days}`,
        `Reason: ${reason}`,
      ];
      await interaction.reply({
        content: "```" + lines.join("\n") + "```",
        ephemeral: true,
      });
    } catch (err: any) {
      await interaction.reply({ content: `❌ ${err.message}`, ephemeral: true });
    }
  }
}
