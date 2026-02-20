/**
 * @file src/utils/modLog.ts
 * @description Provides reusable mod log utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { ContainerBuilder, MessageFlagsBitField, TextChannel } from "discord.js";
import CustomClient from "../base/classes/CustomClient";
import logger from "./logger";

export type ModLogKey =
  | "qoutaLog"
  | "messageLog"
  | "nicknameLog"
  | "channelLog"
  | "moderationLog"
  | "voiceLog"
  | "joinLeaveLog";

export type ModLogPayload =
  | string
  | {
      content?: string;
      components?: ContainerBuilder[];
      flags?: number;
    };

/**
 * @description Retrieves mod log channel id for shared utility behavior.
 * @param client - Input client required to retrieve the required data.
 * @param key - Input key required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
export function getModLogChannelId(client: CustomClient, key: ModLogKey): string | null {
  const map = client.config.modLogChannelIds;
  if (!map) return null;
  const id = map[key];
  return id ? String(id) : null;
}

/**
 * @description Sends mod log for shared utility behavior.
 * @param client - Input client required to send outgoing data.
 * @param key - Input key required to send outgoing data.
 * @param payload - Input payload required to send outgoing data.
 * @returns True when the check passes; otherwise false.
 */
export async function sendModLog(
  client: CustomClient,
  key: ModLogKey,
  payload: ModLogPayload
): Promise<boolean> {
  const channelId = getModLogChannelId(client, key);
  if (!channelId) {
    logger.warn(`[ModLog] Missing channel id for ${key}.`);
    return false;
  }

  const messageOptions =
    typeof payload === "string"
      ? { content: payload }
      : {
          content: payload.content,
          components: payload.components,
          flags:
            payload.flags ??
            (payload.components ? MessageFlagsBitField.Flags.IsComponentsV2 : undefined),
        };

  try {
    const channel = await client.channels.fetch(channelId);
    if (!channel || !channel.isTextBased()) {
      logger.warn(`[ModLog] Channel ${channelId} for ${key} not available or not text-based.`);
      return false;
    }

    await (channel as TextChannel).send(messageOptions);
    return true;
  } catch (err) {
    logger.error(`[ModLog] Failed to send ${key} log`, err);
    return false;
  }
}
