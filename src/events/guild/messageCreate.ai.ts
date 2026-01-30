// src/events/messageCreate.ai.ts
import { Events, Message } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import AiChatService from "../../ai/services/AiChatService";

export default class AiMessageCreateEvent extends Event {
  constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "AI mention responder",
      once: false,
    });
  }

  async Execute(message: Message) {
    if (message.author.bot) return;
    if (!message.mentions.has(this.client.user!)) return;

    const question = message.content
      .replace(`<@${this.client.user!.id}>`, "")
      .replace(`<@!${this.client.user!.id}>`, "")
      .trim();

    if (!question) return;

    if ("sendTyping" in message.channel) {
      await message.channel.sendTyping().catch(() => null);
    }
    const result = await AiChatService.answer(question);
    await message.reply(result.answer);
  }
}
