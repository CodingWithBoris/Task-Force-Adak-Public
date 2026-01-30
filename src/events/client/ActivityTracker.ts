import { Events, Message } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import { updateLastSeen } from "../../utils/rosterUtils";

export default class ActivityTracker extends Event {
  constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "Updates roster lastSeen whenever members chat.",
      once: false,
    });
  }

  public async Execute(message: Message) {
    if (!message.guild) return;
    if (message.author.bot) return;
    await updateLastSeen(message.author.id);
  }
}
