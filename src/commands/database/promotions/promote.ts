// src/commands/promote.ts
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

export default class PromoteCommand extends Command {
  constructor(client: CustomClient) {
    super(client, {
      name: "promote",
      description: "Promote a single member by one rank step",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageRoles,
      dm_permission: false,
      cooldown: 5,
      options: [
        {
          name: "user",
          type: ApplicationCommandOptionType.User,
          description: "The member to promote",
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
          description: "Optional notes about the promotion",
          required: false,
        },
        {
          name: "force",
          type: ApplicationCommandOptionType.Boolean,
          description: "Bypass locks/cooldown to force promote",
          required: false,
        },
      ],
    });
  }

  public async Execute(interaction: ChatInputCommandInteraction<CacheType>) {
    if (!interaction.guild) {
      return interaction.reply({
        content: "This command can only be used in a server.",
        ephemeral: true,
      });
    }

    const member = interaction.options.getMember("user") as GuildMember;
    const chosenNext = interaction.options.getString("next_rank", false) ?? undefined;
    const notes = interaction.options.getString("notes", false) ?? undefined;
    const force = interaction.options.getBoolean("force", false) ?? false;

    const entry = await RosterEntryModel.findOne({ discordId: member.id });
    if (!force && entry?.promoLockedUntil && entry.promoLockedUntil > new Date()) {
      return interaction.reply({
        content: `🚫 Cannot promote ${member.user.tag}: locked until ${entry.promoLockedUntil
          .toISOString()
          .slice(0, 10)}`,
        ephemeral: true,
      });
    }

    try {
      const service = new PromotionService(this.client);
      const { previous, next } = await service.promoteSingle(
        member,
        undefined,
        notes,
        chosenNext,
        force,
        force
      );

      const lines = [
        `✅ ${member.user.tag} promoted from **${previous}** to **${next}**.`,
        "```",
        `Name: <@${member.user.id}>`,
        `Rank: ${previous} -> ${next}`,
        `notes: ${notes ?? "None"}`,
      ];
      if (force) lines.push("force: true");
      lines.push("```");

      await interaction.reply({ content: lines.join("\n"), ephemeral: true });
    } catch (err: any) {
      await interaction.reply({
        content: `🚫 ${err.message}`,
        ephemeral: true,
      });
    }
  }
}
