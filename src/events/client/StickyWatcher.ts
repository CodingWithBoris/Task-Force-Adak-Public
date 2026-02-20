/**
 * @file src/events/client/StickyWatcher.ts
 * @description Handles the sticky watcher event pipeline for client-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { Events, Message } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";

export default class StickyWatcher extends Event {
    /**
 * @description Initializes StickyWatcher with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "Reposts sticky messages to keep them at the bottom of configured channels.",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param message - Input message required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
public async Execute(message: Message): Promise<void> {
    const sticky = (this.client as CustomClient).stickyMessages;
    await sticky.handleIncomingMessage(message);
  }
}
