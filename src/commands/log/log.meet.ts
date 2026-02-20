/**
 * @file src/commands/log/log.meet.ts
 * @description Implements the log meet command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
// src/commands/log/log.meeting.ts
import {
  ChatInputCommandInteraction,
  GuildMember
} from "discord.js";
import SubCommand from "../../base/classes/SubCommand";
import RosterEntryModel from "../../base/schemas/RosterEntry";
import CustomClient from "../../base/classes/CustomClient";
import { getAllowedLogRoleIds } from "./log";
import StatisticsService from "../../base/services/StatisticsService";

export default class LogMeeting extends SubCommand {
    /**
 * @description Initializes LogMeeting with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "log.meeting" });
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

    // Fetch fresh member data to get up-to-date voice channel info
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
    if (!member.roles.cache.some(r => allowedRoles.has(r.id))) {
      return interaction.reply({
        content: "You do not have permission to use this command.",
        ephemeral: true,
      });
    }

    // Voice channel check
    const voiceChannel = member.voice.channel;
    if (!voiceChannel) {
      return interaction.reply({
        content: "You must be in a voice channel to log a meeting.",
        ephemeral: true,
      });
    }

    // Build attendee list
    const attendees = Array.from(voiceChannel.members.values()) as GuildMember[];
    const attendeeTags = attendees.map(m => `<@${m.user.id}>`).join("\n> ") || "None";

    // Event name
    const eventName = interaction.options.getString("event", true);

    // Log template
    const logMessage = `
<#1439692826941063259>
\`\`\`# ${eventName}
## Participants
**\`Host:\`** <@${member.user.id}>
**\`Co-Host:\`** [Name of Co-host]
**\`Attendees:\`**
> ${attendeeTags}

**\`Documentation:\`** [Link to documentation]\`\`\`
`;

    await interaction.reply({ content: logMessage, ephemeral: true });

    // Update database with last event timestamp
    const now = new Date();
    await Promise.all(
      [member, ...attendees].map(m =>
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
