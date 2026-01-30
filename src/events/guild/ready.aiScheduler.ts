// src/events/ready.aiScheduler.ts
import { Events, TextChannel } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";

const TARGET_CHANNEL_ID = "1439680261326377173";

export default class AiDailyMessageEvent extends Event {
  constructor(client: CustomClient) {
    super(client, {
      name: Events.ClientReady,
      description: "AI daily scheduled message",
      once: true,
    });
  }

  async Execute(client: CustomClient) {
    const schedule = async () => {
      const now = new Date();
      const next = new Date();
      next.setHours(12, 0, 0, 0);
      if (now > next) next.setDate(next.getDate() + 1);

      const delay = next.getTime() - now.getTime();

      setTimeout(async () => {
        try {
          const channel = (await client.channels.fetch(
            TARGET_CHANNEL_ID,
          )) as TextChannel;

          await channel.send(
            "📘 **Daily AI Notice**\n\nYou can ask me anything about trainings, factions, or server information by mentioning me.",
          );
        } catch (err) {
          logger.error("[AI] Daily message failed", err);
        }

        schedule();
      }, delay);
    };

    schedule();
  }
}
