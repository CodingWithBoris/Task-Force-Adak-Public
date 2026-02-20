/**
 * @file src/events/guild/MessageStats.ts
 * @description Handles the message stats event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { Events, Message } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import StatisticsService from "../../base/services/StatisticsService";
import logger from "../../utils/logger";

export default class MessageStats extends Event {
    /**
 * @description Initializes MessageStats with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "Tracks message statistics per user and guild.",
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

    if (!message.guildId) return;

    try {
      await StatisticsService.recordMessage(message.guildId, message.author.id);
    } catch (err) {
      logger.error("[Stats] Failed to record message stats", err);
    }
  }
}
