// src/base/events/messageCreate.ts
import { Events, Message, PartialMessage } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";

// trigger on messages that start with "# " (hash + space)
const SQUAD_TRIGGER = "# ";
const SQUAD_REACTIONS = ["\u{1F7E9}", "\u{1F7E7}", "\u{1F7E5}"] as const;

export default class MessageCreateEvent extends Event {
  constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "Auto-react with squad emojis on '#' in specific channels",
      once: false,
    });
  }

  async Execute(raw: Message | PartialMessage) {
    // fetch if partial
    if (raw.partial) {
      try {
        await raw.fetch();
      } catch {
        return;
      }
    }
    const message = raw as Message;

    // ignore bots, DMs, outside guild
    if (message.author.bot || !message.guild) return;

    const allowedChannels = new Set(this.client.config.autoReactChannels ?? []);
    if (!allowedChannels.has(message.channel.id)) return;

    // only react if the message starts with "# "
    if (message.content.startsWith(SQUAD_TRIGGER)) {
      try {
        for (const emoji of SQUAD_REACTIONS) {
          await message.react(emoji);
        }
      } catch (err) {
        logger.error("Failed to add squad reactions", err);
      }
    }
  }
}
