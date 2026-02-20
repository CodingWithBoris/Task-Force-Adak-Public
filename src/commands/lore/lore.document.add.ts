/**
 * @file src/commands/lore/lore.document.add.ts
 * @description Implements the lore document add command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  CacheType,
  ChatInputCommandInteraction,
  ChannelType,
  GuildMember,
  MessageFlagsBitField,
  ThreadChannel,
} from "discord.js";
import SubCommand from "../../base/classes/SubCommand";
import CustomClient from "../../base/classes/CustomClient";
import LoreTheaterModel, { ILoreTheater } from "../../base/schemas/LoreTheater";
import LoreTheaterDocumentModel from "../../base/schemas/LoreTheaterDocument";
import { getLoreOpsRoleIds } from "../../utils/loreOps";
import { buildLoreTheaterActionRow, buildLoreTheaterContainer, LORE_THEATER_BUTTON_PREFIX } from "../../utils/loreTheaterMessages";
import logger from "../../utils/logger";

/**
 * @description Parses url for command processing.
 * @param input - Input input required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
function parseUrl(input: string): string | null {
  try {
    const url = new URL(input);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * @description Updates panel message for command processing.
 * @param thread - Input thread required to update existing data.
 * @param record - Input record required to update existing data.
 * @returns Completes after applying side effects for this routine.
 */
async function updatePanelMessage(thread: ThreadChannel, record: ILoreTheater): Promise<void> {
  const docCount = await LoreTheaterDocumentModel.countDocuments({
    theaterThreadId: record.forumThreadId,
  });
  const container = buildLoreTheaterContainer(record, docCount);
  const row = buildLoreTheaterActionRow(record.forumThreadId);

  if (record.panelMessageId) {
    const msg = await thread.messages.fetch(record.panelMessageId).catch(() => null);
    if (msg) {
      await msg.edit({ components: [container, row] }).catch(() => null);
      return;
    }
  }

  const recent = await thread.messages.fetch({ limit: 25 }).catch(() => null);
  const existing = recent?.find((message: any) =>
    message.author?.id === thread.client.user?.id &&
    message.components?.some((rowComp: any) =>
      rowComp.components?.some((comp: any) =>
        typeof comp.customId === "string" && comp.customId.startsWith(`${LORE_THEATER_BUTTON_PREFIX}:`),
      ),
    ),
  );

  if (existing) {
    await existing.edit({ components: [container, row] }).catch(() => null);
    record.panelMessageId = existing.id;
    await record.save().catch(() => null);
    return;
  }

  const sent = await thread.send({
    components: [container, row],
    flags: MessageFlagsBitField.Flags.IsComponentsV2,
  });
  record.panelMessageId = sent.id;
  await record.save().catch(() => null);
}

export default class LoreDocumentAddSubcommand extends SubCommand {
    /**
 * @description Initializes LoreDocumentAddSubcommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "lore.document.add" });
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
      await interaction.editReply({ content: "You do not have permission to manage lore documents." });
      return;
    }

    const channel = interaction.channel;
    if (!channel || channel.type !== ChannelType.PublicThread) {
      await interaction.editReply({ content: "Run this command inside a lore theater thread." });
      return;
    }

    if (client.config.loreTheaterChannelId && channel.parentId !== client.config.loreTheaterChannelId) {
      await interaction.editReply({ content: "This is not a Lore Theater thread." });
      return;
    }

    const title = interaction.options.getString("title", true).trim();
    const urlInput = interaction.options.getString("url", true).trim();
    const url = parseUrl(urlInput);
    if (!title) {
      await interaction.editReply({ content: "Title cannot be empty." });
      return;
    }
    if (!url) {
      await interaction.editReply({ content: "Please provide a valid http/https URL." });
      return;
    }

    let record = await LoreTheaterModel.findOne({ forumThreadId: channel.id }).exec();
    if (!record) {
      await LoreTheaterModel.updateOne(
        { forumThreadId: channel.id },
        {
          $set: {
            forumChannelId: channel.parentId ?? "",
            forumThreadId: channel.id,
            title: channel.name ?? "Lore Theater",
          },
          $setOnInsert: {
            createdById: channel.ownerId ?? undefined,
            memberIds: channel.ownerId ? [channel.ownerId] : [],
          },
        },
        { upsert: true },
      );
      record = await LoreTheaterModel.findOne({ forumThreadId: channel.id }).exec();
    }

    if (!record) {
      await interaction.editReply({ content: "Lore theater record not found." });
      return;
    }

    try {
      await LoreTheaterDocumentModel.create({
        theaterThreadId: channel.id,
        title,
        url,
        createdById: interaction.user.id,
      });
    } catch (err) {
      logger.error("[lore.document.add] Failed to add lore document", err);
      await interaction.editReply({ content: "Failed to add lore document." });
      return;
    }

    await updatePanelMessage(channel as ThreadChannel, record);
    await interaction.editReply({ content: "Lore document added." });
  }
}
