/**
 * @file src/events/guild/messageCreate.gifResponder.ts
 * @description Handles the message create gif responder event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { Events, Message } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";

/**
 * @description Handles trigger for event handling.
 * @param value - Input value required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeTrigger(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * @description Handles random for event handling.
 * @param values - Input values required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function pickRandom(values: string[]): string | null {
  const items = values.map((item) => item.trim()).filter(Boolean);
  if (!items.length) return null;
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * @description Resolves trigger response for event handling.
 * @param triggers - Input triggers required to resolve runtime values.
 * @param content - Input content required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolveTriggerResponse(
  triggers: Record<string, string | string[]>,
  content: string,
): string | null {
  const normalized = normalizeTrigger(content);
  for (const [key, value] of Object.entries(triggers)) {
    if (normalizeTrigger(key) !== normalized) continue;
    const list = Array.isArray(value) ? value : [value];
    return pickRandom(list);
  }
  return null;
}

/**
 * @description Resolves sticker response for event handling.
 * @param triggers - Input triggers required to resolve runtime values.
 * @param stickerIds - Input sticker ids required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolveStickerResponse(
  triggers: Record<string, string | string[]>,
  stickerIds: string[],
): string | null {
  for (const stickerId of stickerIds) {
    const value = triggers[stickerId];
    if (!value) continue;
    const list = Array.isArray(value) ? value : [value];
    return pickRandom(list);
  }
  return null;
}

export default class GifResponderEvent extends Event {
    /**
 * @description Initializes GifResponderEvent with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "GIF responder for a specific channel",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param message - Input message required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
async Execute(message: Message): Promise<void> {
    if (message.author.bot) return;

    const config = this.client.config.gifResponder;
    if (!config?.enabled) return;

    if (!config.channelId || message.channel.id !== config.channelId) return;

    const content = message.content.trim();
    const stickerIds = message.stickers.map((sticker) => sticker.id);

    if (!("send" in message.channel)) return;
    const channel = message.channel as { send: (options: any) => Promise<any> };

    try {
      if (stickerIds.length && config.stickerTriggers) {
        const stickerResponse = resolveStickerResponse(config.stickerTriggers, stickerIds);
        if (stickerResponse) {
          await channel.send({
            stickers: [stickerResponse],
            allowedMentions: { parse: [] },
          });
          return;
        }
      }

      if (!content) return;

      const triggerResponse = config.triggers
        ? resolveTriggerResponse(config.triggers, content)
        : null;

      if (triggerResponse) {
        await channel.send({
          content: triggerResponse,
          allowedMentions: { parse: [] },
        });
        return;
      }

      const randomGif = config.randomGifs ? pickRandom(config.randomGifs) : null;
      if (!randomGif) return;

      await channel.send({
        content: randomGif,
        allowedMentions: { parse: [] },
      });
    } catch (err) {
      logger.error("[gif-responder] Failed to send gif", err);
    }
  }
}
