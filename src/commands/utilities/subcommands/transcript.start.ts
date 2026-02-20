/**
 * @file src/commands/utilities/subcommands/transcript.start.ts
 * @description Implements the transcript start command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { CacheType, ChatInputCommandInteraction, GuildMember, VoiceBasedChannel } from "discord.js";
import SubCommand from "../../../base/classes/SubCommand";
import CustomClient from "../../../base/classes/CustomClient";
import logger from "../../../utils/logger";

export default class TranscriptStartSubCommand extends SubCommand {
    /**
 * @description Initializes TranscriptStartSubCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "transcript.start" });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
public async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    if (!interaction.inGuild() || !interaction.guild) {
      await interaction.reply({ content: "This command can only be used inside a server.", ephemeral: true });
      return;
    }

    const member = (await interaction.guild.members.fetch(interaction.user.id)) as GuildMember;
    const voiceChannel = member.voice.channel as VoiceBasedChannel | null;
    if (!voiceChannel) {
      await interaction.reply({ content: "Join a voice channel first, then run `/transcript start`.", ephemeral: true });
      return;
    }
    if (!voiceChannel.joinable) {
      await interaction.reply({ content: "I cannot join that voice channel (permissions/region).", ephemeral: true });
      return;
    }

    const manager = this.client.transcripts;
    if (!manager.isProviderConfigured()) {
      await interaction.reply({
        content:
          "No speech-to-text provider is configured. Set `STT_PROVIDER=deepgram` and `DEEPGRAM_API_KEY` (or configure `config.stt`) before starting.",
        ephemeral: true,
      });
      return;
    }

    if (manager.getSession(interaction.guildId!)) {
      await interaction.reply({
        content: "A transcript is already running in this server. Stop it before starting another.",
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    const language = interaction.options.getString("language") ?? this.client.config?.stt?.language;
    try {
      await manager.startSession({
        guild: interaction.guild,
        voiceChannel,
        requester: member,
        textChannelId: interaction.channelId,
        language: language || undefined,
      });
    } catch (err) {
      logger.error("[Transcript] Failed to start", err);
      await interaction.editReply({ content: "Failed to start transcript. Check logs for details." });
      return;
    }

    await interaction.editReply({
      content: `Listening in **${voiceChannel.name}** with provider \`${manager.getProviderId()}\`${
        language ? ` (lang: ${language})` : ""
      }. I will stay until you run \`/transcript stop\` or disconnect me.`,
    });
  }
}
