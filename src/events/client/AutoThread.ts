/**
 * @file src/events/client/AutoThread.ts
 * @description Handles the auto thread event pipeline for client-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
// src/events/guild/AutoThread.ts
import Event from "../../base/classes/Event";
import {
  Events,
  Message,
  TextChannel,
  ThreadAutoArchiveDuration,
} from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import IConfig from "../../base/interfaces/IConfig";
import logger from "../../utils/logger";
import { buildMessagePayload } from "../../utils/messages";

export default class AutoThread extends Event {
  config: IConfig;
    /**
 * @description Initializes AutoThread with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "Auto‑creates a thread for every log in #event‑logs",
      once: false,
    });
    this.config = this.client.config;
  }

    /**
 * @description Executes the main routine for event handling.
 * @param message - Input message required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
async Execute(message: Message) {
    // 1) Ignore DMs, bots (including itself), and other channels:
    const logChannelIds = this.client.config.logChannelIds ?? [];

    if (
      !message.guild ||
      message.author.bot ||
      !logChannelIds.includes(message.channelId)
    )
      return;

    // 2) Cast channel & guard:
    const logChannel = message.channel as TextChannel;
    if (
      !logChannel.permissionsFor(this.client.user!)?.has("CreatePublicThreads")
    )
      return logger.warn("Missing thread perms in event‑logs!");

    // 3) Start a thread on the new message:
    try {
      const thread = await message.startThread({
        name:
          message.content.length > 0
            ? `Talk in here`
            : `Discussion Thread`,
        autoArchiveDuration: ThreadAutoArchiveDuration.OneHour,
        reason: "Keeping event‑logs tidy",
      });

      // 4) (Optional) Post a welcome prompt in the thread:
      await thread.send(
        buildMessagePayload({
          tone: "info",
          title: "Event Discussion",
          body:
            "Use this thread to discuss the event. If you'd like to leave a rating, use this format:\n" +
            "```txt\n" +
            "Rating: 1-10/10\n" +
            "Feedback:\n" +
            "Final Thoughts:\n" +
            "```",
        }),
      );
    } catch (err) {
      logger.error("Failed to start thread on log message", err);
    }
  }
}
