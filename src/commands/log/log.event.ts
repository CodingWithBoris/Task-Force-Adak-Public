// src/commands/log/log.events.ts
import {
  ChatInputCommandInteraction,
  GuildMember
} from "discord.js";
import SubCommand from "../../base/classes/SubCommand";
import CustomClient from "../../base/classes/CustomClient";
import { updateLastSeen } from "../../utils/rosterUtils";
import StatisticsService from "../../base/services/StatisticsService";
import { canUseEventLogs } from "../../utils/logAccess";

export default class LogEvents extends SubCommand {
  constructor(client: CustomClient) {
    super(client, { name: "log.events" });
  }

  async Execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild) {
      return interaction.reply({
        content: "This command can only be used in a server.",
        ephemeral: true,
      });
    }

    // Fetch fresh member data (including voice state)
    let member: GuildMember;
    try {
      member = await interaction.guild.members.fetch(interaction.user.id);
    } catch {
      return interaction.reply({
        content: "Could not retrieve your member data.",
        ephemeral: true,
      });
    }

    if (!canUseEventLogs(member, this.client.config)) {
      return interaction.reply({
        content: "You do not have permission to use this command.",
        ephemeral: true,
      });
    }

    // Voice channel check
    const voiceChannel = member.voice.channel;
    if (!voiceChannel) {
      return interaction.reply({
        content: "You must be in a voice channel to log an event.",
        ephemeral: true,
      });
    }

    // Collect attendees
    const attendees = Array.from(
      voiceChannel.members.values()
    ) as GuildMember[];
    const attendeeTags =
      attendees.map((m) => `<@${m.user.id}>`).join("\n> ") || "None";

    // Build & send the log template
    const eventName = interaction.options.getString("event", true);
    const logMessage = `
<#1439680261821567100>

\`\`\`# ${eventName}
## Participants
**\`Host:\`** <@${member.user.id}>
**\`Attendees:\`**
> ${attendeeTags}

## Completed Objectives
* [List of completed objectives]

## Failed Objectives
* [List of failed objectives]

## Status
**\`KIA:\`** [Amount of KIA]
**\`MIA:\`** [Amount of MIA]
**\`VDIA:\`**
> [List of destroyed vehicles]\`\`\`
`;

    await interaction.reply({ content: logMessage, ephemeral: true });

    // Update roster lastSeen for host and attendees
    await Promise.all(
      [member, ...attendees].map(m => updateLastSeen(m.user.id))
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
