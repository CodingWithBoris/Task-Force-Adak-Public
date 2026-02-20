/**
 * @file src/commands/lore/lore.start.ts
 * @description Implements the lore start command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  CacheType,
  ChatInputCommandInteraction,
  ChannelType,
  GuildMember,
  MessageFlagsBitField,
  ThreadAutoArchiveDuration,
} from "discord.js";
import SubCommand from "../../base/classes/SubCommand";
import CustomClient from "../../base/classes/CustomClient";
import LoreTheaterModel from "../../base/schemas/LoreTheater";
import { getLoreOpsRoleIds } from "../../utils/loreOps";
import { buildMessagePayload } from "../../utils/messages";
import { buildLoreTheaterActionRow, buildLoreTheaterContainer } from "../../utils/loreTheaterMessages";
import logger from "../../utils/logger";

export default class LoreStartSubcommand extends SubCommand {
    /**
 * @description Initializes LoreStartSubcommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "lore.start" });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
public async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    if (!interaction.inGuild() || !interaction.guild) {
      await interaction.reply({
        content: "This command can only be used in a server.",
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    const client = this.client as CustomClient;
    let member: GuildMember;
    try {
      member = await interaction.guild.members.fetch(interaction.user.id);
    } catch {
      await interaction.editReply({ content: "Unable to verify your roles." });
      return;
    }

    const managerRoles = getLoreOpsRoleIds(client.config);
    if (!managerRoles.length || !member.roles.cache.some((role) => managerRoles.includes(role.id))) {
      await interaction.editReply({ content: "You do not have permission to start lore theaters." });
      return;
    }

    const theaterName = interaction.options.getString("theater", true).trim();
    const summary = interaction.options.getString("summary", false)?.trim() ?? "";

    const loreChannelId = client.config.loreTheaterChannelId;
    if (!loreChannelId) {
      await interaction.editReply({
        content: "Lore theater channel is not configured.",
      });
      return;
    }

    const loreChannel = await interaction.guild.channels.fetch(loreChannelId).catch(() => null);
    if (!loreChannel || loreChannel.type !== ChannelType.GuildForum) {
      await interaction.editReply({
        content: "Lore theater channel is missing or not a forum channel.",
      });
      return;
    }

    try {
      const botId = client.user?.id;
      const placeholderRecord = {
        forumChannelId: loreChannelId,
        forumThreadId: "pending",
        title: theaterName,
        leadId: undefined,
        memberIds: botId ? [botId] : [],
        docUrl: undefined,
      } as any;
      const placeholderContainer = buildLoreTheaterContainer(placeholderRecord, 0);

      const thread = await loreChannel.threads.create({
        name: theaterName,
        autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
        message: {
          components: [placeholderContainer],
          flags: MessageFlagsBitField.Flags.IsComponentsV2,
        },
      });

      await LoreTheaterModel.updateOne(
        { forumThreadId: thread.id },
        {
          $set: {
            forumChannelId: loreChannelId,
            forumThreadId: thread.id,
            title: theaterName,
            memberIds: botId ? [botId] : [],
            leadId: undefined,
          },
          $setOnInsert: {
            createdById: interaction.user.id,
          },
        },
        { upsert: true },
      );

      const record = await LoreTheaterModel.findOne({ forumThreadId: thread.id }).exec();
      if (record) {
        const starterMessage = await thread.fetchStarterMessage().catch(() => null);
        const container = buildLoreTheaterContainer(record, 0);
        const row = buildLoreTheaterActionRow(thread.id);

        if (starterMessage) {
          await starterMessage.edit({
            components: [container, row],
          }).catch(() => null);
          record.panelMessageId = starterMessage.id;
          await record.save().catch(() => null);
        } else {
          const sent = await thread.send({
            components: [container, row],
            flags: MessageFlagsBitField.Flags.IsComponentsV2,
          });
          record.panelMessageId = sent.id;
          await record.save().catch(() => null);
        }
      }

      const startedLines = [
        "Lore Theater Started",
        `Theater: ${theaterName}`,
        `Started By: <@${interaction.user.id}>`,
      ];
      if (summary) {
        startedLines.push("", "Summary:", summary);
      }
      await thread.send({ content: startedLines.join("\n") }).catch(() => null);

      await interaction.editReply(
        buildMessagePayload({
          tone: "success",
          title: "Lore Theater Started",
          body: `Created thread <#${thread.id}>.`,
        }),
      );
    } catch (err) {
      logger.error("[lore.start] Failed to create lore thread", err);
      await interaction.editReply(
        buildMessagePayload({
          tone: "error",
          title: "Creation Failed",
          body: "Failed to start the lore theater thread.",
        }),
      );
    }
  }
}
