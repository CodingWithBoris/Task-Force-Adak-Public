import {
  CacheType,
  ChatInputCommandInteraction,
  GuildMember,
} from "discord.js";
import SubCommand from "../../base/classes/SubCommand";
import CustomClient from "../../base/classes/CustomClient";
import InvestigatorProfileModel from "../../base/schemas/InvestigatorProfile";
import { getInvestigatorAdminRoleIds } from "../../utils/caseConfig";
import logger from "../../utils/logger";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;

export default class CaseInvestigatorAddSubcommand extends SubCommand {
  constructor(client: CustomClient) {
    super(client, { name: "case.investigator.add" });
  }

  public async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    if (!interaction.inGuild() || !interaction.guild) {
      await interaction.reply({
        content: "This command can only be used in a server.",
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    const client = this.client as CustomClient;
    let member: GuildMember;
    try {
      member = await interaction.guild.members.fetch(interaction.user.id);
    } catch {
      await interaction.editReply({ content: "Unable to verify your roles." });
      return;
    }

    const adminRoleIds = getInvestigatorAdminRoleIds(client.config);
    if (!adminRoleIds.length || !member.roles.cache.some((role) => adminRoleIds.includes(role.id))) {
      await interaction.editReply({
        content: "You do not have permission to manage investigator emails.",
      });
      return;
    }

    const discordId = interaction.options.getString("discord_id", true).trim();
    const email = interaction.options.getString("email", true).trim().toLowerCase();

    if (!/^\d{10,25}$/.test(discordId)) {
      await interaction.editReply({ content: "Discord ID must be numeric." });
      return;
    }

    if (!EMAIL_REGEX.test(email)) {
      await interaction.editReply({ content: "Please provide a valid email address." });
      return;
    }

    try {
      const existing = await InvestigatorProfileModel.findOne({ discordId }).exec();
      if (existing) {
        if (!existing.emails.includes(email)) {
          existing.emails.push(email);
          await existing.save();
        }
      } else {
        await InvestigatorProfileModel.create({
          discordId,
          emails: [email],
        });
      }
    } catch (err) {
      logger.error("[case.investigator.add] Failed to save investigator email", err);
      await interaction.editReply({ content: "Failed to save investigator email." });
      return;
    }

    await interaction.editReply({ content: "Investigator email saved." });
  }
}
