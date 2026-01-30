import { Events, Message } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import StatisticsService from "../../base/services/StatisticsService";
import logger from "../../utils/logger";

export default class MessageStats extends Event {
  constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "Tracks message statistics per user and guild.",
      once: false,
    });
  }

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
