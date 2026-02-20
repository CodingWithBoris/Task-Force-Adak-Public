/**
 * @file src/events/client/VoiceStateUpdate.ts
 * @description Handles the voice state update event pipeline for client-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import {
  ContainerBuilder,
  Events,
  SeparatorBuilder,
  TextChannel,
  TextDisplayBuilder,
  VoiceState,
} from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import IConfig from "../../base/interfaces/IConfig";
import { updateLastSeen } from "../../utils/rosterUtils";
import { sendModLog } from "../../utils/modLog";
import StatisticsService from "../../base/services/StatisticsService";
import logger from "../../utils/logger";

/**
 * @description Formats duration for event handling.
 * @param ms - Input ms required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

export default class VoiceStateUpdate extends Event {
  config: IConfig;

    /**
 * @description Initializes VoiceStateUpdate with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.VoiceStateUpdate,
      description: "Handles users joining or leaving voice channels",
      once: false,
    });
    this.config = this.client.config;
  }

    /**
 * @description Executes the main routine for event handling.
 * @param oldState - Input old state required to execute the routine.
 * @param newState - Input new state required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
async Execute(oldState: VoiceState, newState: VoiceState) {
    try {
      const waitingRoomChannelId = this.config.waitingRoom;
      const officeChannelIds = this.config.offices;

      if (!newState.channel || newState.channel.id !== waitingRoomChannelId) {
        throw new Error("User is not in the waiting room channel.");
      }

      const guild = newState.guild;

      for (const officeChannelId of officeChannelIds) {
        const officeChannel = guild.channels.cache.get(officeChannelId);

        if (!officeChannel || !officeChannel.isVoiceBased() || officeChannel.members.size === 0) {
          continue;
        }

        for (const [, member] of officeChannel.members) {
          try {
            await member.send(
              `<@${newState.member?.user.id}> is waiting in the Waiting Room.`
            );
          } catch {
            const vcChat = officeChannel.guild.channels.cache.find(
              (channel) =>
                channel.isTextBased() &&
                channel.name.toLowerCase() ===
                  `${officeChannel.name.toLowerCase()} chat`
            );

            if (vcChat && vcChat.isTextBased()) {
              await (vcChat as TextChannel).send(
                `@${member.user.tag}, ${newState.member?.user.tag} is waiting in the Waiting Room.`
              );
            }
          }
        }
      }
    } catch (error) {
      // Handle the error silently or log it elsewhere if needed
    }
    const client = this.client as CustomClient;

    if (newState.channelId && newState.channelId !== oldState.channelId) {
      await updateLastSeen(newState.member?.id);
    }

    const member = newState.member ?? oldState.member;
    if (!member || member.user.bot) return;

    const oldChannelId = oldState.channelId;
    const newChannelId = newState.channelId;

    if (oldChannelId === newChannelId) return;

    const now = Date.now();

    try {
      await StatisticsService.handleVoiceStateUpdate(oldState, newState, new Date(now));
    } catch (err) {
      logger.error("[Stats] Failed to record voice stats", err);
    }

    if (oldChannelId && !newChannelId) {
      const session = client.voiceSessions.get(member.id);
      const durationMs = session ? now - session.joinedAt : null;
      client.voiceSessions.delete(member.id);

      const header = new TextDisplayBuilder().setContent("# Voice Left");
      const details = new TextDisplayBuilder().setContent(
        [
          `User: ${member.user.tag} (${member.id})`,
          `Channel: <#${oldChannelId}>`,
          `Duration: ${durationMs === null ? "Unknown" : formatDuration(durationMs)}`,
          `Left At: <t:${Math.floor(now / 1000)}:F>`,
        ].join("\n")
      );
      const divider = new SeparatorBuilder().setDivider(true).setSpacing(1);
      const container = new ContainerBuilder()
        .addTextDisplayComponents(header)
        .addSeparatorComponents(divider)
        .addTextDisplayComponents(details);

      await sendModLog(client, "voiceLog", { components: [container] });
      return;
    }

    if (!oldChannelId && newChannelId) {
      client.voiceSessions.set(member.id, { channelId: newChannelId, joinedAt: now });

      const header = new TextDisplayBuilder().setContent("# Voice Joined");
      const details = new TextDisplayBuilder().setContent(
        [
          `User: ${member.user.tag} (${member.id})`,
          `Channel: <#${newChannelId}>`,
          `Joined At: <t:${Math.floor(now / 1000)}:F>`,
        ].join("\n")
      );
      const divider = new SeparatorBuilder().setDivider(true).setSpacing(1);
      const container = new ContainerBuilder()
        .addTextDisplayComponents(header)
        .addSeparatorComponents(divider)
        .addTextDisplayComponents(details);

      await sendModLog(client, "voiceLog", { components: [container] });
      return;
    }

    if (oldChannelId && newChannelId) {
      const session = client.voiceSessions.get(member.id);
      const durationMs = session ? now - session.joinedAt : null;

      const leaveHeader = new TextDisplayBuilder().setContent("# Voice Left");
      const leaveDetails = new TextDisplayBuilder().setContent(
        [
          `User: ${member.user.tag} (${member.id})`,
          `Channel: <#${oldChannelId}>`,
          `Duration: ${durationMs === null ? "Unknown" : formatDuration(durationMs)}`,
          `Left At: <t:${Math.floor(now / 1000)}:F>`,
        ].join("\n")
      );
      const leaveDivider = new SeparatorBuilder().setDivider(true).setSpacing(1);
      const leaveContainer = new ContainerBuilder()
        .addTextDisplayComponents(leaveHeader)
        .addSeparatorComponents(leaveDivider)
        .addTextDisplayComponents(leaveDetails);

      await sendModLog(client, "voiceLog", { components: [leaveContainer] });

      client.voiceSessions.set(member.id, { channelId: newChannelId, joinedAt: now });

      const joinHeader = new TextDisplayBuilder().setContent("# Voice Joined");
      const joinDetails = new TextDisplayBuilder().setContent(
        [
          `User: ${member.user.tag} (${member.id})`,
          `Channel: <#${newChannelId}>`,
          `Joined At: <t:${Math.floor(now / 1000)}:F>`,
        ].join("\n")
      );
      const joinDivider = new SeparatorBuilder().setDivider(true).setSpacing(1);
      const joinContainer = new ContainerBuilder()
        .addTextDisplayComponents(joinHeader)
        .addSeparatorComponents(joinDivider)
        .addTextDisplayComponents(joinDetails);

      await sendModLog(client, "voiceLog", { components: [joinContainer] });
    }
  }
}
