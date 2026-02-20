/**
 * @file src/events/guild/messageCreate.ai.ts
 * @description Handles the message create ai event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
// src/events/messageCreate.ai.ts
import { Events, Message } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import AiChatService from "../../ai/services/AiChatService";
import ErrorHandler from "../../utils/ErrorHandler";

export default class AiMessageCreateEvent extends Event {
    /**
 * @description Initializes AiMessageCreateEvent with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "AI mention responder",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param message - Input message required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
async Execute(message: Message) {
    if (message.author.bot) return;

    if (message.mentions.everyone) return;
    if (!message.mentions.has(this.client.user!, { ignoreEveryone: true, ignoreRoles: true })) return;

    const aiChannels = this.client.config.aiChannels ?? [];
    const isAiChannel = aiChannels.includes(message.channel.id);

    const question = message.content
      .replace(`<@${this.client.user!.id}>`, "")
      .replace(`<@!${this.client.user!.id}>`, "")
      .trim();

    if (!question) return;

    try {
      if ("sendTyping" in message.channel) {
        await message.channel.sendTyping().catch(() => null);
      }
      const result = await AiChatService.answer(question, {
        userId: message.author.id,
        channelId: message.channel.id,
        guildId: message.guildId ?? undefined,
        useHistory: isAiChannel,
      });
      const safeAnswer = result.answer
        .replace(/@everyone/g, "@\u200beveryone")
        .replace(/@here/g, "@\u200bhere");
      await message.reply({ content: safeAnswer, allowedMentions: { parse: [] } });
    } catch (err) {
      await ErrorHandler.handleMessageError(err as Error, message);
    }
  }
}
