/**
 * @file src/utils/stickyMessage.ts
 * @description Provides reusable sticky message utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { Message, TextChannel, Collection, MessageResolvable, MessageFlagsBitField } from "discord.js";
import CustomClient from "../base/classes/CustomClient";
import logger from "./logger";

export type StickyMessagePayload = Parameters<TextChannel["send"]>[0];
export type StickyMessageBuilder = () => StickyMessagePayload;
export type StickyMessageDetector = (message: Message) => boolean;

interface StickyEntry {
  builder: StickyMessageBuilder;
  messageId?: string;
  posting: boolean;
  pendingRefresh: boolean;
  detector?: StickyMessageDetector;
  purgeBeforePost: boolean;
}

interface StickyRegisterOptions {
  detector?: StickyMessageDetector;
  initialMessageId?: string;
  purgeBeforePost?: boolean;
}

export default class StickyMessageManager {
  private entries = new Map<string, StickyEntry>();

    /**
 * @description Initializes StickyMessageManager with dependencies required for shared utility behavior.
 * @param client - Input client required to run this routine.
 */
constructor(private readonly client: CustomClient) {}

    /**
 * @description Handles logic for shared utility behavior.
 * @param channelId - Input channel id required to run this routine.
 * @param builder - Input builder required to run this routine.
 * @param options - Input options required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
public async register(
    channelId: string,
    builder: StickyMessageBuilder,
    options: StickyRegisterOptions = {},
  ): Promise<void> {
    const detector = options.detector;
    const initialMessageId = options.initialMessageId;
    const purgeBeforePost = options.purgeBeforePost ?? false;
    const existing = this.entries.get(channelId);
    if (existing) {
      existing.builder = builder;
      existing.detector = detector;
      existing.purgeBeforePost = purgeBeforePost;
      if (initialMessageId) existing.messageId = initialMessageId;
    } else {
      this.entries.set(channelId, {
        builder,
        posting: false,
        pendingRefresh: false,
        detector,
        purgeBeforePost,
        messageId: initialMessageId,
      });
    }
    let foundId: string | null = initialMessageId ?? null;
    if (!foundId && detector) {
      foundId = await this.locateExistingMessage(channelId, detector);
      if (foundId) {
        const entry = this.entries.get(channelId);
        if (entry) entry.messageId = foundId;
      }
    }
    if (!foundId) {
      await this.refresh(channelId);
    }
  }

    /**
 * @description Handles logic for shared utility behavior.
 * @param channelId - Input channel id required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
public unregister(channelId: string): void {
    this.entries.delete(channelId);
  }

    /**
 * @description Handles incoming message for shared utility behavior.
 * @param message - Input message required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
public async handleIncomingMessage(message: Message): Promise<void> {
    if (message.author.id === this.client.user?.id) return;
    const entry = this.entries.get(message.channelId);
    if (!entry) return;
    await this.refresh(message.channelId);
  }

    /**
 * @description Handles logic for shared utility behavior.
 * @param channelId - Input channel id required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
private async refresh(channelId: string): Promise<void> {
    const entry = this.entries.get(channelId);
    if (!entry) return;

    entry.pendingRefresh = true;
    if (entry.posting) return;

    entry.posting = true;
    try {
      while (entry.pendingRefresh) {
        entry.pendingRefresh = false;

        const channel = await this.client.channels.fetch(channelId).catch(() => null);
        if (!channel || !channel.isTextBased()) {
          logger.warn(`[StickyMessageManager] Channel ${channelId} unavailable or not text based.`);
          break;
        }
        const textChannel = channel as TextChannel;

        if (entry.purgeBeforePost) {
          const recent = await textChannel.messages.fetch({ limit: 25 }).catch(() => null);
          if (recent) {
            for (const msg of recent.values()) {
              if (msg.author.id === this.client.user?.id) {
                await msg.delete().catch(() => null);
              }
            }
          }
        } else if (entry.messageId) {
          const existing = await textChannel.messages.fetch(entry.messageId).catch(() => null);
          if (existing) await existing.delete().catch(() => null);
        }

        const payload = await entry.builder();
        const sent = await textChannel.send(payload).catch((err) => {
          logger.error("[StickyMessageManager] Failed to send sticky message", err);
          return null;
        });
        if (!sent) break;
        entry.messageId = sent.id;
      }
    } finally {
      entry.posting = false;
    }
  }

    /**
 * @description Handles existing message for shared utility behavior.
 * @param channelId - Input channel id required to run this routine.
 * @param detector - Input detector required to run this routine.
 * @returns Resolves when the routine has finished.
 */
private async locateExistingMessage(channelId: string, detector: StickyMessageDetector): Promise<string | null> {
    const channel = await this.client.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased()) return null;
    const messages = (await channel.messages.fetch({ limit: 25 }).catch(() => null)) as Collection<string, Message> | null;
    if (!messages) return null;
    const stickyMessage = messages.find((msg) => detector(msg));
    return stickyMessage?.id ?? null;
  }
}
