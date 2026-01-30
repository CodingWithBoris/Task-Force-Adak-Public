import { Events, Message } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";

export default class StickyWatcher extends Event {
  constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "Reposts sticky messages to keep them at the bottom of configured channels.",
      once: false,
    });
  }

  public async Execute(message: Message): Promise<void> {
    const sticky = (this.client as CustomClient).stickyMessages;
    await sticky.handleIncomingMessage(message);
  }
}
