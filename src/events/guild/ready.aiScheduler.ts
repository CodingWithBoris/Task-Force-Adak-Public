/**
 * @file src/events/guild/ready.aiScheduler.ts
 * @description Handles the ready ai scheduler event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
// src/events/ready.aiScheduler.ts
import { Events, TextChannel } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";

const TARGET_CHANNEL_ID = "1439680261326377173";

export default class AiDailyMessageEvent extends Event {
    /**
 * @description Initializes AiDailyMessageEvent with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.ClientReady,
      description: "AI daily scheduled message",
      once: true,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param client - Input client required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
async Execute(client: CustomClient) {
        /**
 * @description Handles logic for event handling.
 * @returns Resolves when the routine has finished.
 */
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
