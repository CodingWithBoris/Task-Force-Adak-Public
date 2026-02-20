/**
 * @file src/events/client/ActivityTracker.ts
 * @description Handles the activity tracker event pipeline for client-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { Events, Message } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import { updateLastSeen } from "../../utils/rosterUtils";

export default class ActivityTracker extends Event {
    /**
 * @description Initializes ActivityTracker with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "Updates roster lastSeen whenever members chat.",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param message - Input message required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
public async Execute(message: Message) {
    if (!message.guild) return;
    if (message.author.bot) return;
    await updateLastSeen(message.author.id);
  }
}
