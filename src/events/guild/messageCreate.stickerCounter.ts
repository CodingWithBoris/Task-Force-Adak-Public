/**
 * @file src/events/guild/messageCreate.stickerCounter.ts
 * @description Handles the message create sticker counter event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { Events, Message } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import StickerCounterModel from "../../base/schemas/StickerCounter";
import logger from "../../utils/logger";

type StickerCounterConfig = {
  channelId: string;
  stickerId: string;
  messageId?: string;
  label?: string;
  enabled?: boolean;
};

/**
 * @description Builds counter content for event handling.
 * @param label - Input label required to build the required output.
 * @param count - Input count required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildCounterContent(label: string | undefined, count: number): string {
  const safeLabel = label?.trim();
  const formatted = Number.isFinite(count) ? count.toLocaleString("en-US") : "0";
  if (safeLabel) return `**${safeLabel}:** ${formatted}`;
  return `**Sticker Counter:** ${formatted}`;
}

export default class StickerCounterEvent extends Event {
    /**
 * @description Initializes StickerCounterEvent with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "Tracks sticker counters for configured channels.",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param message - Input message required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
public async Execute(message: Message): Promise<void> {
    if (!message.guild || message.author.bot || message.system || message.webhookId) {
      return;
    }

    const counters = this.client.config.stickerCounters ?? [];
    if (!counters.length) return;

    const stickerIds = message.stickers.map((sticker) => sticker.id);
    if (!stickerIds.length) return;

    const channelId = message.channelId;
    const matches = counters.filter(
      (entry) => entry.enabled !== false && entry.channelId === channelId
    );
    if (!matches.length) return;

    const matchedCounters = matches.filter((entry) => stickerIds.includes(entry.stickerId));
    if (!matchedCounters.length) return;

    for (const entry of matchedCounters) {
      await this.incrementCounter(message, entry);
    }
  }

    /**
 * @description Handles counter for event handling.
 * @param message - Input message required to run this routine.
 * @param entry - Input entry required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
private async incrementCounter(message: Message, entry: StickerCounterConfig): Promise<void> {
    const guildId = message.guildId;
    if (!guildId) return;

    try {
      const record = await StickerCounterModel.findOneAndUpdate(
        { guildId, channelId: entry.channelId, stickerId: entry.stickerId },
        {
          $setOnInsert: {
            guildId,
            channelId: entry.channelId,
            stickerId: entry.stickerId,
          },
          $inc: { count: 1 },
        },
        { new: true, upsert: true }
      ).lean();

      if (!record) return;

      const channel = message.channel;
      if (!channel.isTextBased()) return;
      const content = buildCounterContent(entry.label, record.count ?? 0);
      if (!("send" in channel)) return;
      const sent = await channel.send({ content, allowedMentions: { parse: [] } });
      await StickerCounterModel.updateOne(
        { _id: record._id },
        { $set: { messageId: sent.id } }
      );
    } catch (err) {
      logger.error("[StickerCounter] Failed to update counter", err);
    }
  }
}
