/**
 * @file src/commands/database/promotions/promolock.ts
 * @description Implements the promolock command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
// src/commands/database/promotions/promolock.ts
import {
  ApplicationCommandOptionType,
  CacheType,
  ChatInputCommandInteraction,
  EmbedBuilder,
  GuildMember,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../../base/classes/Command";
import CustomClient from "../../../base/classes/CustomClient";
import Category from "../../../base/enums/Category";
import RosterEntryModel from "../../../base/schemas/RosterEntry";
import CaseService from "../../../base/services/CaseService";

export default class PromoLockCommand extends Command {
    /**
 * @description Initializes PromoLockCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "promolock",
      description: "Lock or unlock a member's promotion eligibility",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageRoles,
      dm_permission: false,
      cooldown: 5,
      options: [
        {
          name: "user",
          type: ApplicationCommandOptionType.User,
          description: "The member to lock/unlock",
          required: true,
        },
        {
          name: "duration",
          type: ApplicationCommandOptionType.Integer,
          description: "Lock duration in days (0 to unlock immediately)",
          required: true,
          min_value: 0,
        },
        {
          name: "reason",
          type: ApplicationCommandOptionType.String,
          description: "Optional reason for the lock",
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
    const days = interaction.options.getInteger("duration", true);
    const reason = interaction.options.getString("reason", false) ?? "No reason provided";

    try {
      const entry = await RosterEntryModel.findOne({ discordId: member.id });
      if (!entry) throw new Error("Roster entry not found.");

      if (days === 0) {
        entry.promoLockedUntil = undefined;
      } else {
        const until = new Date();
        until.setDate(until.getDate() + days);
        entry.promoLockedUntil = until;
      }
      await entry.save();

      await CaseService.recordInfraction(this.client, {
        guild: interaction.guild,
        targetId: member.id,
        executorId: interaction.user.id,
        rule: days === 0 ? "Promotion Unlock" : "Promotion Lock",
        note: `${reason} (${days} day(s))`,
      });

      const logTargets = this.client.config.Moderation.Channels.punishmentLogs;
      const channelIds = Array.isArray(logTargets) ? logTargets : [logTargets];
      for (const channelId of channelIds) {
        if (!channelId) continue;
        const channel = await interaction.guild.channels.fetch(channelId);
        if (!channel?.isTextBased() || channel.isDMBased()) continue;
        await channel.send({
          embeds: [
            new EmbedBuilder()
              .setTitle(days === 0 ? "Promotion Unlocked" : "Promotion Locked")
              .setDescription(
                `**User:** ${member.user.tag} (${member.id})\n` +
                  `**Duration:** ${days} day(s)\n` +
                  `**Reason:** ${reason}`,
              )
              .setTimestamp(),
          ],
        });
      }

      const status =
        days === 0
          ? "unlocked"
          : `locked for ${days} day(s) until ${entry.promoLockedUntil?.toISOString().slice(0, 10)}`;
      await interaction.reply({
        content: `${member.user.tag} promotion ${status}.\nReason: ${reason}`,
        ephemeral: true,
      });
    } catch (err: any) {
      await interaction.reply({
        content: err.message,
        ephemeral: true,
      });
    }
  }
}
