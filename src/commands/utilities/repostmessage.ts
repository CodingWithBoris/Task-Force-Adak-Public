/**
 * @file src/commands/utilities/repostmessage.ts
 * @description Implements the repostmessage command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ApplicationCommandOptionType,
  CacheType,
  ChannelType,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import { buildRepostRow, scheduleNextReminder } from "../../utils/repostManager";
import RepostJobModel from "../../base/schemas/RepostJob";
import logger from "../../utils/logger";

/**
 * @description Creates id for command processing.
 * @returns Returns the computed result for this routine.
 */
function makeId() {
  return `repost_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default class RepostMessageCommand extends Command {
    /**
 * @description Initializes RepostMessageCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "repostmessage",
      description:
        "Send a message with a button that reposts until acknowledged, then reappears in 12 hours.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageMessages,
      dm_permission: false,
      cooldown: 5,
      options: [
        {
          name: "message",
          description: "Content to send",
          type: ApplicationCommandOptionType.String,
          required: true,
        },
        {
          name: "button_label",
          description: "Label for the button (default: Acknowledge)",
            type: ApplicationCommandOptionType.String,
          required: false,
        },
      ],
    });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
public async Execute(interaction: ChatInputCommandInteraction<CacheType>) {
    if (!interaction.guild) {
      return interaction.reply({
        content: "Use this inside a server.",
        ephemeral: true,
      });
    }

    const targetChannelId =
      this.client.config.repostChannelId ||
      this.client.config.RepostChannelId;
    if (!targetChannelId) {
      return interaction.reply({
        content: "Config missing `repostChannelId`. Please add it to config.json.",
        ephemeral: true,
      });
    }

    const targetChannel = await interaction.guild.channels.fetch(targetChannelId);

    if (!targetChannel || !targetChannel.isTextBased() || targetChannel.isDMBased()) {
      return interaction.reply({
        content: "Please pick a text channel.",
        ephemeral: true,
      });
    }

    const content = interaction.options.getString("message", true);
    const buttonLabel =
      interaction.options.getString("button_label") || "Acknowledge";
    const customId = makeId();

    await RepostJobModel.findOneAndUpdate(
      { jobId: customId },
      {
        channelId: targetChannel.id,
        content,
        buttonLabel,
        nextPostAt: null,
        reminderIndex: 0,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    try {
      const sent = await targetChannel.send({
        content,
        components: [buildRepostRow(customId, buttonLabel)],
      });
      await RepostJobModel.updateOne(
        { jobId: customId },
        { $set: { messageId: sent.id } }
      );
      logger.info(`[Repost] posted initial message job=${customId} channel=${targetChannel.id}`);
    } catch (err) {
      logger.error(`[Repost] failed to send initial message job=${customId} channel=${targetChannel.id}`, err);
      return interaction.reply({
        content: "Failed to send the message to the repost channel. Check bot permissions.",
        ephemeral: true,
      });
    }

    try {
      await scheduleNextReminder(this.client, customId);
    } catch (err) {
      logger.error(`[Repost] failed to schedule reminders job=${customId}`, err);
    }

    await interaction.reply({
      content: `Posted with a repost button in <#${targetChannel.id}>.`,
      ephemeral: true,
    });
  }
}
