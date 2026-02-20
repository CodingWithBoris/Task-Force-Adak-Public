/**
 * @file src/commands/log/log.train.ts
 * @description Implements the log train command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
// src/commands/log/log.training.ts
import {
  ChatInputCommandInteraction,
  GuildMember,
} from "discord.js";
import SubCommand from "../../base/classes/SubCommand";
import RosterEntryModel from "../../base/schemas/RosterEntry";
import CustomClient from "../../base/classes/CustomClient";
import { getAllowedLogRoleIds } from "./log";
import StatisticsService from "../../base/services/StatisticsService";

export default class LogTraining extends SubCommand {
    /**
 * @description Initializes LogTraining with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "log.training" });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
async Execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild) {
      return interaction.reply({
        content: "This command must be used in a server.",
        ephemeral: true,
      });
    }

    let member: GuildMember;
    try {
      member = await interaction.guild.members.fetch(interaction.user.id);
    } catch {
      return interaction.reply({
        content: "Could not retrieve your member data.",
        ephemeral: true,
      });
    }

    const allowedRoles = new Set(getAllowedLogRoleIds(this.client.config));
    if (!member.roles.cache.some((r) => allowedRoles.has(r.id))) {
      return interaction.reply({
        content: "You do not have permission to use this command.",
        ephemeral: true,
      });
    }

    const voiceChannel = member.voice.channel;
    if (!voiceChannel) {
      return interaction.reply({
        content: "You must be in a voice channel to log training.",
        ephemeral: true,
      });
    }

    const attendees = Array.from(voiceChannel.members.values()) as GuildMember[];
    const attendeeTags =
      attendees.map((m) => `<@${m.user.id}>`).join("\n> ") || "None";
    const eventName = interaction.options.getString("event", true);

    const logMessage = `
<#1439680261821567101>
\`\`\`# ${eventName}
## Participants
**\`Host:\`** <@${member.user.id}>
**\`Co-Host:\`** [Name of Co-host]
**\`Attendees:\`**
> ${attendeeTags}\`\`\`
`;

    await interaction.reply({ content: logMessage, ephemeral: true });

    const now = new Date();
    await Promise.all(
      [member, ...attendees].map((m) =>
        RosterEntryModel.findOneAndUpdate(
          { discordId: m.user.id },
          { lastEvent: now },
          { upsert: false }
        )
      )
    );

    const participantIds = attendees
      .filter((m) => !m.user.bot)
      .map((m) => m.user.id);
    await StatisticsService.recordEventParticipants(
      interaction.guild.id,
      participantIds
    );
  }
}
