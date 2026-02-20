/**
 * @file src/commands/utilities/subcommands/transcript.stop.ts
 * @description Implements the transcript stop command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { CacheType, ChatInputCommandInteraction, TextChannel } from "discord.js";
import SubCommand from "../../../base/classes/SubCommand";
import CustomClient from "../../../base/classes/CustomClient";

export default class TranscriptStopSubCommand extends SubCommand {
    /**
 * @description Initializes TranscriptStopSubCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "transcript.stop" });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
public async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    if (!interaction.inGuild() || !interaction.guildId) {
      await interaction.reply({ content: "This command can only be used inside a server.", ephemeral: true });
      return;
    }

    const manager = this.client.transcripts;
    const session = manager.getSession(interaction.guildId);
    if (!session) {
      await interaction.reply({ content: "No active transcript found for this server.", ephemeral: true });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    const format = (interaction.options.getString("format") as "txt" | "md" | null) ?? "txt";
    const postToChannel = interaction.options.getBoolean("post_to_channel") ?? false;

    const stopResult = await manager.stopSession(interaction.guildId, "manual stop", format);
    const attachment = manager.buildAttachment(stopResult);
    const summary = `Transcript stopped. Captured ${stopResult.entries.length} entries over ${this.formatDuration(
      stopResult.durationMs,
    )}. Segments captured: ${session.capturedSegments}.`;
    const diagnostic =
      stopResult.entries.length === 0
        ? "No speech detected; ensure the bot is undeafened and your STT key is valid. If this persists, enable TRANSCRIPT_DEBUG=1 and share logs."
        : undefined;

    if (postToChannel && interaction.channel && interaction.channel.isTextBased()) {
      const channel = interaction.channel as TextChannel;
      await channel.send({
      content: `${summary}\nStarted <t:${Math.floor(stopResult.startedAt / 1000)}:f> by <@${session.requestedBy}>.${
        diagnostic ? `\n${diagnostic}` : ""
      }`,
        files: [attachment],
      });
    }

    await interaction.editReply({
      content: `${summary}${diagnostic ? `\n${diagnostic}` : ""} Download below.`,
      files: [attachment],
    });
  }

    /**
 * @description Formats duration for command processing.
 * @param ms - Input ms required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
private formatDuration(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60)
      .toString()
      .padStart(2, "0");
    const seconds = (totalSeconds % 60).toString().padStart(2, "0");
    return `${minutes}:${seconds}`;
  }
}
