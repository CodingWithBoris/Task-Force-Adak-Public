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

export function getModLogChannelId(client: CustomClient, key: ModLogKey): string | null {
  const map = client.config.modLogChannelIds;
  if (!map) return null;
  const id = map[key];
  return id ? String(id) : null;
}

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
