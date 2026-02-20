/**
 * @file src/base/services/TranscriptManager.ts
 * @description Provides the transcript manager service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import {
  AudioReceiveStream,
  EndBehaviorType,
  VoiceConnection,
  VoiceConnectionStatus,
  entersState,
  joinVoiceChannel,
} from "@discordjs/voice";
import { AttachmentBuilder, Guild, GuildMember, Snowflake, VoiceBasedChannel } from "discord.js";
import OpusScript from "opusscript";
import CustomClient from "../classes/CustomClient";
import { createSpeechToTextProvider, SpeechToTextConfig } from "./stt";
import { SpeechToTextProvider, SpeechToTextResult } from "./stt/types";
import logger from "../../utils/logger";

export interface TranscriptEntry {
  timestampMs: number;
  userId: Snowflake;
  displayName: string;
  text: string;
  confidence?: number;
}

export interface TranscriptSession {
  guildId: Snowflake;
  channelId: Snowflake;
  startedAt: number;
  voiceConnection: VoiceConnection;
  entries: TranscriptEntry[];
  lastEntryByUser: Map<Snowflake, TranscriptEntry>;
  requestedBy: Snowflake;
  textChannelId?: Snowflake;
  language?: string;
  ending?: boolean;
  capturedSegments: number;
}

export interface TranscriptStopResult {
  entries: TranscriptEntry[];
  durationMs: number;
  startedAt: number;
  fileName: string;
  format: "txt" | "md";
  content: string;
}

/**
 * Manages per-guild transcript sessions and bridges Discord voice -> PCM -> STT provider.
 */
export class TranscriptManager {
  private readonly client: CustomClient;
  private readonly provider: SpeechToTextProvider;
  private readonly sessions: Map<Snowflake, TranscriptSession> = new Map();
  private readonly displayNameCache: Map<string, string> = new Map();
  private readonly debug: boolean;
  private readonly sampleRate: (typeof OpusScript)["VALID_SAMPLING_RATES"][number] = 48_000;
  private readonly opusChannels = 2;
  private readonly targetChannels = 1;
  private readonly duplicateWindowMs = 20_000;
  private readonly duplicateMinChars = 24;
  private readonly duplicateMinWords = 4;
  private readonly duplicateWordOverlap = 0.9;
  private readonly duplicateLengthRatio = 0.7;
  private readonly duplicateSubstringRatio = 0.85;

    /**
   * @description Initializes TranscriptManager with dependencies required for service orchestration.
   * @param client - Input client required to run this routine.
   * @param sttConfig - Input stt config required to run this routine.
   */
constructor(client: CustomClient, sttConfig?: SpeechToTextConfig) {
    this.client = client;
    const cfg = sttConfig ?? client.config?.stt;
    this.provider = createSpeechToTextProvider(cfg);
    this.debug = Boolean((cfg as any)?.debug ?? process.env.TRANSCRIPT_DEBUG);
  }

    /**
   * @description Checks whether provider configured meets expected conditions for service orchestration.
   * @returns True when the check passes; otherwise false.
   */
isProviderConfigured(): boolean {
    return this.provider.isConfigured();
  }

    /**
   * @description Retrieves provider id for service orchestration.
   * @returns Returns the computed result for this routine.
   */
getProviderId(): string {
    return this.provider.id;
  }

    /**
   * @description Retrieves session for service orchestration.
   * @param guildId - Input guild id required to retrieve the required data.
   * @returns Returns the computed result for this routine.
   */
getSession(guildId: Snowflake): TranscriptSession | undefined {
    return this.sessions.get(guildId);
  }

    /**
   * @description Starts session for service orchestration.
   * @param opts - Input opts required to start the workflow.
   * @returns Resolves when the routine has finished.
   */
async startSession(opts: {
    guild: Guild;
    voiceChannel: VoiceBasedChannel;
    requester: GuildMember;
    textChannelId?: Snowflake;
    language?: string;
  }): Promise<TranscriptSession> {
    const existing = this.sessions.get(opts.guild.id);
    if (existing) {
      throw new Error("A transcript session is already active in this guild.");
    }

    const connection = joinVoiceChannel({
      channelId: opts.voiceChannel.id,
      guildId: opts.guild.id,
      adapterCreator: opts.guild.voiceAdapterCreator,
      selfDeaf: false,
      selfMute: true,
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 15_000);

    // Allow more concurrent listener registrations to avoid warnings in busy calls.
    (connection.receiver as any).setMaxListeners?.(20);
    (connection.receiver.speaking as any).setMaxListeners?.(20);

    // Stage channels require speaking permission to receive audio; unsuppress if applicable.
    if ((opts.voiceChannel as any).type === 13 /* StageVoice */) {
      try {
        await opts.guild.members.me?.voice.setSuppressed(false);
      } catch (err) {
        logger.warn("[Transcript] Unable to unsuppress in stage channel", err);
      }
    }

    const session: TranscriptSession = {
      guildId: opts.guild.id,
      channelId: opts.voiceChannel.id,
      voiceConnection: connection,
      entries: [],
      lastEntryByUser: new Map(),
      startedAt: Date.now(),
      requestedBy: opts.requester.id,
      textChannelId: opts.textChannelId,
      language: opts.language,
      capturedSegments: 0,
    };

    // Wire listeners
    connection.receiver.speaking.on("start", (userId) => this.handleSpeaking(session, userId));
    connection.on("error", (err) => logger.error("[Transcript] Voice connection error", err));
    connection.on("stateChange", (_, newState) => {
      if (newState.status === VoiceConnectionStatus.Disconnected && !session.ending) {
        this.stopSession(session.guildId, "Voice connection lost").catch((err) =>
          logger.error("[Transcript] Failed to stop after disconnect", err),
        );
      }
    });

    this.sessions.set(opts.guild.id, session);
    this.log(`Session started in ${opts.voiceChannel.id}`);
    return session;
  }

    /**
   * @description Stops session for service orchestration.
   * @param guildId - Input guild id required to stop the workflow.
   * @param reason - Input reason required to stop the workflow.
   * @param format - Input format required to stop the workflow.
   * @returns Resolves when the routine has finished.
   */
async stopSession(guildId: Snowflake, reason = "stopped", format: "txt" | "md" = "txt"): Promise<TranscriptStopResult> {
    const session = this.sessions.get(guildId);
    if (!session) {
      throw new Error("No active transcript in this guild.");
    }
    session.ending = true;
    this.sessions.delete(guildId);

    try {
      session.voiceConnection.destroy();
    } catch (err) {
      logger.warn("[Transcript] Failed to destroy voice connection", err);
    }

    const durationMs = Date.now() - session.startedAt;
    const content = this.formatTranscript(session.entries, format);
    const fileName = `transcript-${session.guildId}-${Math.floor(session.startedAt / 1000)}.${format}`;

    logger.info(`[Transcript] Session ended (${reason}). Entries=${session.entries.length} Duration=${durationMs}ms`);
    return {
      entries: session.entries,
      durationMs,
      startedAt: session.startedAt,
      content,
      fileName,
      format,
    };
  }

    /**
   * @description Builds attachment for service orchestration.
   * @param result - Input result required to build the required output.
   * @returns Returns the computed result for this routine.
   */
buildAttachment(result: TranscriptStopResult): AttachmentBuilder {
    return new AttachmentBuilder(Buffer.from(result.content, "utf8"), {
      name: result.fileName,
      description: "Voice transcript",
    });
  }

    /**
   * @description Handles speaking for service orchestration.
   * @param session - Input session required to handle this routine.
   * @param userId - Input user id required to handle this routine.
   * @returns Completes after applying side effects for this routine.
   */
private handleSpeaking(session: TranscriptSession, userId: Snowflake): void {
    if (session.ending) return;
    const startedAt = Date.now();
    const receiverStream = session.voiceConnection.receiver.subscribe(userId, {
      end: {
        behavior: EndBehaviorType.AfterSilence,
        duration: 1000,
      },
    });

    const decoder = this.createOpusDecoder();

    this.pipeSpeech(session, userId, startedAt, receiverStream, decoder).catch((err) =>
      logger.error("[Transcript] Failed to process speech", err),
    );
  }

    /**
   * @description Handles speech for service orchestration.
   * @param session - Input session required to run this routine.
   * @param userId - Input user id required to run this routine.
   * @param speechStartedAt - Input speech started at required to run this routine.
   * @param receiverStream - Input receiver stream required to run this routine.
   * @param decoder - Input decoder required to run this routine.
   * @returns Completes after applying side effects for this routine.
   */
private async pipeSpeech(
    session: TranscriptSession,
    userId: Snowflake,
    speechStartedAt: number,
    receiverStream: AudioReceiveStream,
    decoder: OpusScript,
  ): Promise<void> {
    const pcmChunks: Buffer[] = [];
    let decoderFailed = false;

        /**
     * @description Handles packet for service orchestration.
     * @param packet - Input packet required to run this routine.
     * @returns Returns the computed result for this routine.
     */
const onPacket = (packet: Buffer) => {
      if (decoderFailed) return;
      try {
        pcmChunks.push(decoder.decode(packet));
      } catch (err) {
        decoderFailed = true;
        logger.error("[Transcript] Decoder error", err);
      }
    };

    let finished = false;
    let onReceiverError: ((err: Error) => void) | undefined;
    let onStreamEnd: (() => void) | undefined;
        /**
     * @description Handles logic for service orchestration.
     * @param resolve - Input resolve required to run this routine.
     * @returns Returns the computed result for this routine.
     */
const cleanup = (resolve: () => void) => {
      if (finished) return;
      finished = true;
      receiverStream.off("data", onPacket);
      if (onReceiverError) receiverStream.off("error", onReceiverError);
      if (onStreamEnd) {
        receiverStream.off("end", onStreamEnd);
        receiverStream.off("close", onStreamEnd);
      }
      try {
        decoder.delete?.();
      } catch {
        // ignore cleanup errors
      }
      resolve();
    };

    const done = new Promise<void>((resolve) => {
      onReceiverError = (err: Error) => {
        logger.error("[Transcript] Receiver error", err);
        cleanup(resolve);
      };
      onStreamEnd = () => cleanup(resolve);
      receiverStream.on("data", onPacket);
      receiverStream.once("error", onReceiverError);
      receiverStream.once("end", onStreamEnd);
      receiverStream.once("close", onStreamEnd);
    });

    await done;

    if (session.ending) return;

    const pcmStereo = Buffer.concat(pcmChunks);
    if (pcmStereo.length === 0) return;
    const { pcm, channels } = this.downmixToMono(pcmStereo);

    session.capturedSegments += 1;
    this.log(
      `Captured segment #${session.capturedSegments} from ${userId}, pcm=${pcm.length} bytes, startedAt=${speechStartedAt}`,
    );

    let transcript: SpeechToTextResult | null = null;
    try {
      transcript = await this.provider.transcribe({
        pcm,
        language: session.language ?? this.client.config?.stt?.language,
        sampleRate: this.sampleRate,
        channels,
        userId,
      });
    } catch (err) {
      logger.error("[Transcript] STT failed", err);
      this.log(`PCM length=${pcm.length}`);
    }

    const text = transcript?.text?.trim();
    if (!text) return;

    const timestampMs = speechStartedAt - session.startedAt;
    const lastEntry = session.lastEntryByUser.get(userId);
    if (lastEntry && this.isLikelyDuplicate(lastEntry, text, timestampMs)) {
      const prevNormalized = this.normalizeTranscriptText(lastEntry.text);
      const nextNormalized = this.normalizeTranscriptText(text);
      if (nextNormalized.length > prevNormalized.length) {
        lastEntry.text = text;
      }
      if (typeof transcript?.confidence === "number") {
        if (typeof lastEntry.confidence === "number") {
          lastEntry.confidence = Math.max(lastEntry.confidence, transcript.confidence);
        } else {
          lastEntry.confidence = transcript.confidence;
        }
      }
      this.log(`Skipped duplicate segment from ${userId}: "${text}"`);
      return;
    }

    const displayName = await this.getDisplayName(session.guildId, userId);
    const entry: TranscriptEntry = {
      timestampMs,
      userId,
      displayName,
      text,
      confidence: transcript?.confidence,
    };
    session.entries.push(entry);
    session.lastEntryByUser.set(userId, entry);
    this.log(`Transcripted segment from ${displayName}: "${text}"`);
  }

    /**
   * @description Retrieves display name for service orchestration.
   * @param guildId - Input guild id required to retrieve the required data.
   * @param userId - Input user id required to retrieve the required data.
   * @returns Resolves when the routine has finished.
   */
private async getDisplayName(guildId: Snowflake, userId: Snowflake): Promise<string> {
    const cacheKey = `${guildId}:${userId}`;
    const cached = this.displayNameCache.get(cacheKey);
    if (cached) return cached;

    const guild = this.client.guilds.cache.get(guildId);
    if (guild) {
      try {
        const member = await guild.members.fetch(userId);
        const name = member.displayName;
        this.displayNameCache.set(cacheKey, name);
        return name;
      } catch {
        // fall through
      }
    }

    try {
      const user = await this.client.users.fetch(userId);
      const name = user.username;
      this.displayNameCache.set(cacheKey, name);
      return name;
    } catch {
      return userId;
    }
  }

    /**
   * @description Formats transcript for service orchestration.
   * @param entries - Input entries required to format outgoing content.
   * @param format - Input format required to format outgoing content.
   * @returns Returns the computed result for this routine.
   */
private formatTranscript(entries: TranscriptEntry[], format: "txt" | "md"): string {
    const lines = entries
      .sort((a, b) => a.timestampMs - b.timestampMs)
      .map((entry) => `[${this.formatTimestamp(entry.timestampMs)}] (${entry.displayName}): ${entry.text}`);

    if (format === "md") {
      return ["# Voice Transcript", ...lines.map((l) => `- ${l}`)].join("\n");
    }

    return lines.join("\n");
  }

    /**
   * @description Formats timestamp for service orchestration.
   * @param ms - Input ms required to format outgoing content.
   * @returns Returns the computed result for this routine.
   */
private formatTimestamp(ms: number): string {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600)
      .toString()
      .padStart(2, "0");
    const minutes = Math.floor((totalSeconds % 3600) / 60)
      .toString()
      .padStart(2, "0");
    const seconds = (totalSeconds % 60).toString().padStart(2, "0");
    return `${hours}:${minutes}:${seconds}`;
  }

    /**
   * @description Logs logic for service orchestration.
   * @param message - Input message required to record the operation.
   * @returns Completes after applying side effects for this routine.
   */
private log(message: string): void {
    if (!this.debug) return;
    logger.debug(`[Transcript][debug] ${message}`);
  }

    /**
   * @description Creates opus decoder for service orchestration.
   * @returns Returns the computed result for this routine.
   */
private createOpusDecoder(): OpusScript {
    const application = OpusScript.Application?.AUDIO ?? 2049;
    return new OpusScript(this.sampleRate, this.opusChannels, application, { wasm: false });
  }

    /**
   * @description Handles to mono for service orchestration.
   * @param pcmStereo - Input pcm stereo required to run this routine.
   * @returns Returns the computed result for this routine.
   */
private downmixToMono(pcmStereo: Buffer): { pcm: Buffer; channels: number } {
    if (this.opusChannels !== 2 || pcmStereo.length % 4 !== 0) {
      return { pcm: pcmStereo, channels: this.opusChannels };
    }

    const frameCount = pcmStereo.length / 4;
    const mono = Buffer.allocUnsafe(frameCount * 2);

    for (let i = 0, o = 0; i < pcmStereo.length; i += 4, o += 2) {
      const left = pcmStereo.readInt16LE(i);
      const right = pcmStereo.readInt16LE(i + 2);
      mono.writeInt16LE((left + right) >> 1, o);
    }

    return { pcm: mono, channels: this.targetChannels };
  }

    /**
   * @description Checks whether likely duplicate meets expected conditions for service orchestration.
   * @param previous - Input previous required to evaluate the current condition.
   * @param nextText - Input next text required to evaluate the current condition.
   * @param nextTimestampMs - Input next timestamp ms required to evaluate the current condition.
   * @returns True when the check passes; otherwise false.
   */
private isLikelyDuplicate(previous: TranscriptEntry, nextText: string, nextTimestampMs: number): boolean {
    const deltaMs = nextTimestampMs - previous.timestampMs;
    if (deltaMs < 0 || deltaMs > this.duplicateWindowMs) return false;

    const prevNormalized = this.normalizeTranscriptText(previous.text);
    const nextNormalized = this.normalizeTranscriptText(nextText);
    if (!prevNormalized || !nextNormalized) return false;

    const maxLength = Math.max(prevNormalized.length, nextNormalized.length);
    if (maxLength < this.duplicateMinChars) return false;

    if (prevNormalized === nextNormalized) return true;

    const prevTokens = this.tokenizeForSimilarity(prevNormalized);
    const nextTokens = this.tokenizeForSimilarity(nextNormalized);
    if (Math.min(prevTokens.length, nextTokens.length) < this.duplicateMinWords) return false;

    const lengthRatio = Math.min(prevNormalized.length, nextNormalized.length) / maxLength;
    if (
      (prevNormalized.includes(nextNormalized) || nextNormalized.includes(prevNormalized)) &&
      lengthRatio >= this.duplicateSubstringRatio
    ) {
      return true;
    }

    const overlap = this.wordOverlapRatio(prevTokens, nextTokens);
    return overlap >= this.duplicateWordOverlap && lengthRatio >= this.duplicateLengthRatio;
  }

    /**
   * @description Handles transcript text for service orchestration.
   * @param text - Input text required to run this routine.
   * @returns Returns the computed result for this routine.
   */
private normalizeTranscriptText(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

    /**
   * @description Handles for similarity for service orchestration.
   * @param text - Input text required to run this routine.
   * @returns Returns the computed result for this routine.
   */
private tokenizeForSimilarity(text: string): string[] {
    return text.split(" ").filter((token) => token.length >= 3);
  }

    /**
   * @description Handles overlap ratio for service orchestration.
   * @param aTokens - Input a tokens required to run this routine.
   * @param bTokens - Input b tokens required to run this routine.
   * @returns Returns the computed result for this routine.
   */
private wordOverlapRatio(aTokens: string[], bTokens: string[]): number {
    if (!aTokens.length || !bTokens.length) return 0;
    const aSet = new Set(aTokens);
    const bSet = new Set(bTokens);
    let intersection = 0;
    for (const token of aSet) {
      if (bSet.has(token)) intersection += 1;
    }
    const shorter = Math.min(aSet.size, bSet.size);
    return shorter === 0 ? 0 : intersection / shorter;
  }
}
