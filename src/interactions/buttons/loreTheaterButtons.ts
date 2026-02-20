/**
 * @file src/interactions/buttons/loreTheaterButtons.ts
 * @description Defines interaction handling for lore theater buttons, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { ButtonInteraction, MessageFlagsBitField } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import LoreTheaterModel, { ILoreTheater } from "../../base/schemas/LoreTheater";
import LoreTheaterDocumentModel from "../../base/schemas/LoreTheaterDocument";
import GoogleDocsService from "../../base/services/GoogleDocsService";
import { buildLoreTheaterActionRow, buildLoreTheaterContainer, LORE_THEATER_BUTTON_PREFIX } from "../../utils/loreTheaterMessages";
import { buildMessagePayload } from "../../utils/messages";
import { getLoreOpsRoleIds, getLoreOpsEmails } from "../../utils/loreOps";
import logger from "../../utils/logger";

/**
 * @description Handles logic for interaction handling.
 * @param interaction - Input interaction required to run this routine.
 * @param payload - Input payload required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
async function respond(
  interaction: ButtonInteraction,
  payload: Parameters<typeof buildMessagePayload>[0],
): Promise<void> {
  const message = buildMessagePayload(payload);
  if (interaction.deferred || interaction.replied) {
    await interaction.editReply({ content: message.content });
    return;
  }
  await interaction.reply({ ...message, flags: MessageFlagsBitField.Flags.Ephemeral });
}

/**
 * @description Fetches thread for interaction handling.
 * @param interaction - Input interaction required to fetch required data.
 * @param threadId - Input thread id required to fetch required data.
 * @returns Resolves when the routine has finished.
 */
async function fetchThread(interaction: ButtonInteraction, threadId: string) {
  if (interaction.channel && interaction.channel.isThread() && interaction.channel.id === threadId) {
    return interaction.channel;
  }
  if (!interaction.guild) return null;
  const channel = await interaction.guild.channels.fetch(threadId).catch(() => null);
  return channel && channel.isThread() ? channel : null;
}

/**
 * @description Retrieves or create theater for interaction handling.
 * @param thread - Input thread required to retrieve the required data.
 * @param guildId - Input guild id required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
async function getOrCreateTheater(thread: any, guildId: string): Promise<ILoreTheater> {
  const base = {
    forumChannelId: thread.parentId ?? "",
    forumThreadId: thread.id,
    title: thread.name ?? "Lore Theater",
  };
  await LoreTheaterModel.updateOne(
    { forumThreadId: thread.id },
    {
      $set: { title: base.title, forumChannelId: base.forumChannelId },
      $setOnInsert: {
        createdById: thread.ownerId ?? undefined,
        memberIds: thread.ownerId ? [thread.ownerId] : [],
      },
    },
    { upsert: true },
  );
  const record = await LoreTheaterModel.findOne({ forumThreadId: thread.id }).exec();
  if (!record) {
    throw new Error("Lore theater record not found after upsert.");
  }
  return record;
}

/**
 * @description Updates panel message for interaction handling.
 * @param thread - Input thread required to update existing data.
 * @param record - Input record required to update existing data.
 * @param docCount - Input doc count required to update existing data.
 * @returns Completes after applying side effects for this routine.
 */
async function updatePanelMessage(
  thread: any,
  record: ILoreTheater,
  docCount: number,
): Promise<void> {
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

/**
 * @description Handles lore theater button for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleLoreTheaterButton(
  client: CustomClient,
  interaction: ButtonInteraction,
): Promise<void> {
  if (!interaction.inGuild() || !interaction.guild) {
    await respond(interaction, {
      tone: "error",
      title: "Guild Required",
      body: "This action must be used in a server.",
    });
    return;
  }

  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferReply({ flags: MessageFlagsBitField.Flags.Ephemeral }).catch(() => null);
  }

  const parts = interaction.customId.split(":");
  if (parts.length < 3) return;
  const action = parts[1];
  const threadId = parts[2];

  const thread = await fetchThread(interaction, threadId);
  if (!thread) {
    await respond(interaction, {
      tone: "error",
      title: "Thread Missing",
      body: "This thread could not be found.",
    });
    return;
  }

  const cfg = client.config;
  if (cfg.loreTheaterChannelId && thread.parentId !== cfg.loreTheaterChannelId) {
    await respond(interaction, {
      tone: "error",
      title: "Wrong Channel",
      body: "This action is only available in the Lore Theater channel.",
    });
    return;
  }

  const record = await getOrCreateTheater(thread, interaction.guildId);
  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  if (!member) {
    await respond(interaction, {
      tone: "error",
      title: "Member Missing",
      body: "Could not resolve your member record.",
    });
    return;
  }

  if (action === "claim") {
    const allowedRoles = getLoreOpsRoleIds(cfg);
    if (allowedRoles.length && !member.roles.cache.some((role) => allowedRoles.includes(role.id))) {
      await respond(interaction, {
        tone: "error",
        title: "Permission Required",
        body: "You must be in the Sub-Department of Lore/Operations to claim a theater.",
      });
      return;
    }

    if (record.leadId && record.leadId !== interaction.user.id) {
      await respond(interaction, {
        tone: "warning",
        title: "Already Claimed",
        body: "This theater already has a lead.",
      });
      return;
    }

    record.leadId = interaction.user.id;
    if (!record.memberIds.includes(interaction.user.id)) {
      record.memberIds.push(interaction.user.id);
    }
    await record.save();
    await thread.members.add(interaction.user.id).catch(() => null);

    if (record.docId) {
      const emails = await getLoreOpsEmails([interaction.user.id]);
      if (emails.length) {
        const docsService = new GoogleDocsService(client);
        await docsService.addEditors(record.docId, emails);
      }
    }

    const docCount = await LoreTheaterDocumentModel.countDocuments({ theaterThreadId: record.forumThreadId });
    await updatePanelMessage(thread, record, docCount);
    await respond(interaction, {
      tone: "success",
      title: "Theater Claimed",
      body: "You are now the lead for this theater.",
    });
    return;
  }

  if (action === "join") {
    if (!record.memberIds.includes(interaction.user.id)) {
      record.memberIds.push(interaction.user.id);
      await record.save();
    }
    await thread.members.add(interaction.user.id).catch(() => null);

    if (record.docId) {
      const emails = await getLoreOpsEmails([interaction.user.id]);
      if (emails.length) {
        const docsService = new GoogleDocsService(client);
        await docsService.addEditors(record.docId, emails);
      }
    }

    const docCount = await LoreTheaterDocumentModel.countDocuments({ theaterThreadId: record.forumThreadId });
    await updatePanelMessage(thread, record, docCount);
    await respond(interaction, {
      tone: "success",
      title: "Joined Theater",
      body: "You have joined this theater.",
    });
    return;
  }

  if (action === "leave") {
    if (!record.memberIds.includes(interaction.user.id)) {
      await respond(interaction, {
        tone: "warning",
        title: "Not Listed",
        body: "You are not listed as a member of this theater.",
      });
      return;
    }

    record.memberIds = record.memberIds.filter((id) => id !== interaction.user.id);
    if (record.leadId === interaction.user.id) {
      record.leadId = undefined;
    }
    await record.save();
    await thread.members.remove(interaction.user.id).catch(() => null);

    const docCount = await LoreTheaterDocumentModel.countDocuments({ theaterThreadId: record.forumThreadId });
    await updatePanelMessage(thread, record, docCount);
    await respond(interaction, {
      tone: "success",
      title: "Left Theater",
      body: "You have left this theater.",
    });
    return;
  }

  if (action === "docs") {
    const docs = await LoreTheaterDocumentModel.find(
      { theaterThreadId: record.forumThreadId },
      { title: 1, url: 1 },
    )
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    if (!docs.length) {
      await respond(interaction, {
        tone: "info",
        title: "No Documents",
        body: "No documents have been linked to this theater yet.",
      });
      return;
    }

    const lines = docs.map((doc) => `- ${doc.title}: ${doc.url}`);
    await respond(interaction, {
      tone: "info",
      title: "Other Documents",
      body: lines.join("\n"),
    });
    return;
  }

  logger.warn(`[LoreTheater] Unknown action: ${action}`);
}
