/**
 * @file src/events/guild/LoreTheaterThreadCreate.ts
 * @description Handles the lore theater thread create event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { Events, MessageFlagsBitField, ThreadChannel } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import LoreTheaterModel from "../../base/schemas/LoreTheater";
import LoreTheaterDocumentModel from "../../base/schemas/LoreTheaterDocument";
import { buildLoreTheaterActionRow, buildLoreTheaterContainer, LORE_THEATER_BUTTON_PREFIX } from "../../utils/loreTheaterMessages";
import { getLoreOpsEmails } from "../../utils/loreOps";
import GoogleDocsService from "../../base/services/GoogleDocsService";
import logger from "../../utils/logger";

/**
 * @description Handles existing panel for event handling.
 * @param thread - Input thread required to run this routine.
 * @returns Resolves when the routine has finished.
 */
async function findExistingPanel(thread: ThreadChannel): Promise<string | null> {
  const recent = await thread.messages.fetch({ limit: 25 }).catch(() => null);
  const panel = recent?.find((message) => {
    const anyMessage = message as any;
    return (
      message.author?.id === thread.client.user?.id &&
      Array.isArray(anyMessage.components) &&
      anyMessage.components.some((row: any) =>
        Array.isArray(row?.components) &&
        row.components.some(
          (comp: any) =>
            typeof comp?.customId === "string" && comp.customId.startsWith(`${LORE_THEATER_BUTTON_PREFIX}:`),
        ),
      )
    );
  });
  return panel?.id ?? null;
}

/**
 * @description Updates panel message for event handling.
 * @param thread - Input thread required to update existing data.
 * @param record - Input record required to update existing data.
 * @returns Completes after applying side effects for this routine.
 */
async function updatePanelMessage(
  thread: ThreadChannel,
  record: any,
): Promise<void> {
  const docCount = await LoreTheaterDocumentModel.countDocuments({ theaterThreadId: record.forumThreadId });
  const container = buildLoreTheaterContainer(record, docCount);
  const row = buildLoreTheaterActionRow(record.forumThreadId);

  if (record.panelMessageId) {
    const msg = await thread.messages.fetch(record.panelMessageId).catch(() => null);
    if (msg) {
      await msg.edit({ components: [container, row] }).catch(() => null);
      return;
    }
  }

  const existingPanel = await findExistingPanel(thread);
  if (existingPanel) {
    const msg = await thread.messages.fetch(existingPanel).catch(() => null);
    if (msg) {
      await msg.edit({ components: [container, row] }).catch(() => null);
    }
    record.panelMessageId = existingPanel;
    await record.save().catch(() => null);
    return;
  }

  const message = await thread.send({
    components: [container, row],
    flags: MessageFlagsBitField.Flags.IsComponentsV2,
  });
  record.panelMessageId = message.id;
  await record.save().catch(() => null);
}

export default class LoreTheaterThreadCreate extends Event {
    /**
 * @description Initializes LoreTheaterThreadCreate with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.ThreadCreate,
      description: "Posts lore theater controls when a new theater thread is created.",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param thread - Input thread required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
public async Execute(thread: ThreadChannel): Promise<void> {
    const client = this.client as CustomClient;
    const cfg = client.config;
    const parentId = thread.parentId ?? "";
    const targetChannelId = cfg.loreTheaterChannelId;

    if (!targetChannelId || parentId !== targetChannelId) return;
    if (!thread.isThread()) return;

    try {
      await LoreTheaterModel.updateOne(
        { forumThreadId: thread.id },
        {
          $set: {
            forumChannelId: parentId,
            forumThreadId: thread.id,
            title: thread.name ?? "Lore Theater",
          },
          $setOnInsert: {
            createdById: thread.ownerId ?? undefined,
            memberIds: thread.ownerId ? [thread.ownerId] : [],
          },
        },
        { upsert: true },
      );

      const record = await LoreTheaterModel.findOne({ forumThreadId: thread.id }).exec();
      if (!record) return;

            /**
 * @description Formats date label for event handling.
 * @param date - Input date required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
const formatDateLabel = (date: Date): string => {
        const month = date.getMonth() + 1;
        const day = date.getDate();
        const year = date.getFullYear();
        return `${month}.${day}.${year}`;
      };

      let creatorName = "";
      let creatorUsername = "";
      if (thread.ownerId && thread.guild) {
        const member = await thread.guild.members.fetch(thread.ownerId).catch(() => null);
        if (member) {
          creatorName = member.displayName;
          creatorUsername = member.user.username;
        }
      }

      let needsSave = false;
      if (!record.discordNickname && creatorName) {
        record.discordNickname = creatorName;
        needsSave = true;
      }
      if (!record.discordUsername && creatorUsername) {
        record.discordUsername = creatorUsername;
        needsSave = true;
      }
      if (!record.loreVersion) {
        record.loreVersion = "1.0";
        needsSave = true;
      }
      if (!record.loreDate) {
        record.loreDate = formatDateLabel(new Date());
        needsSave = true;
      }
      if (!record.approvalLabel) {
        record.approvalLabel = "SDoLO Senior Officer";
        needsSave = true;
      }
      if (!record.securityLabel) {
        record.securityLabel = "SDoLO";
        needsSave = true;
      }
      if (!record.statusLabel) {
        record.statusLabel = "Open";
        needsSave = true;
      }
      if (!record.factions || record.factions.length === 0) {
        record.factions = ["* TBD"];
        needsSave = true;
      }
      if (!record.writers || record.writers.length === 0) {
        record.writers = creatorName
          ? [`* ${creatorName} (${thread.ownerId ?? ""})`]
          : ["* TBD"];
        needsSave = true;
      }

      let savedInDocCreation = false;
      if (!record.docId) {
        const docsConfig = client.config.loreTheaterSystem;
        const shouldCreateDoc = Boolean(docsConfig?.docTemplateId || docsConfig?.docFolderId);
        if (shouldCreateDoc) {
          try {
            const docsService = new GoogleDocsService(client);
            const docTitle = `Lore Theater - ${record.title}`;
            let targetFolderId = docsConfig?.docFolderId ?? undefined;
            const supportsAllDrives = Boolean(
              docsConfig?.supportsAllDrives ?? client.config.caseSystem?.supportsAllDrives,
            );
            if (docsConfig?.docFolderId) {
              targetFolderId = await docsService.ensureChildFolder(
                docsConfig.docFolderId,
                record.title,
                supportsAllDrives,
              );
            }

            const created = await docsService.createLoreTheaterDocument(docTitle, targetFolderId);
            record.docId = created.documentId;
            record.docUrl = created.documentUrl;
            record.docTitle = docTitle;
            record.docFolderId = targetFolderId;
            await record.save();
            savedInDocCreation = true;

            await docsService.replacePlaceholders(record.docId, {
              "{Theater}": record.title,
              "{{THEATER_NAME}}": record.title,
              "{{THEATER_THREAD_ID}}": record.forumThreadId,
              "{{THEATER_CREATED_BY}}": record.createdById ?? "",
              "{{THEATER_DOC_URL}}": record.docUrl ?? "",
              "{{Discord Nickname}}": record.discordNickname ?? "",
              "{{Discord Username}}": record.discordUsername ?? "",
              "{{LORE_VERSION}}": record.loreVersion ?? "1.0",
              "{{DATE}}": record.loreDate ?? formatDateLabel(new Date()),
              "{{CASE_APPROVAL}}": record.approvalLabel ?? "SDoLO Senior Officer",
              "{{CASE_APPROVAL}}}": record.approvalLabel ?? "SDoLO Senior Officer",
              "{{CASE_SECURITY}}": record.securityLabel ?? "SDoLO",
              "{{CASE_STATUS}}": record.statusLabel ?? "Open",
            });

            await docsService.replaceBetweenMarkers(
              record.docId,
              "{{Factions_Start}}",
              "{{Factions_End}}",
              record.factions ?? ["* TBD"],
            );

            await docsService.replaceBetweenMarkers(
              record.docId,
              "{{Writers_Start}}",
              "{{Writers_End}}",
              record.writers ?? ["* TBD"],
            );

            const memberEmails = await getLoreOpsEmails(record.memberIds ?? []);
            if (memberEmails.length) {
              await docsService.addEditors(record.docId, memberEmails);
            }
          } catch (err) {
            logger.error("[LoreTheater] Failed to create Google Doc", err);
          }
        }
      }

      if (needsSave && !savedInDocCreation) {
        await record.save().catch(() => null);
      }

      await updatePanelMessage(thread, record);
    } catch (err) {
      logger.error("[LoreTheater] Failed to post thread controls", err);
    }
  }
}
