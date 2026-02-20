/**
 * @file src/commands/ai/addDocument.ts
 * @description Implements the add document command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
// src/commands/ai/addDocument.ts
import { ChatInputCommandInteraction, PermissionsBitField } from "discord.js";
import Command from "../../base/classes/Command";
import Category from "../../base/enums/Category";
import AiContextService from "../../ai/services/AiContextService";
import { buildMessagePayload } from "../../utils/messages";
import { InputValidator } from "../../utils/InputValidator";
import AuditLog from "../../utils/AuditLog";
import logger from "../../utils/logger";

export default class AddAiDocumentCommand extends Command {
    /**
 * @description Initializes AddAiDocumentCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: any) {
    super(client, {
      name: "adddoc",
      description: "Add a new document to the AI knowledge base",
      category: Category.Utilities,
      options: [
        {
          name: "title",
          description: "Title of the document",
          type: 3, // STRING
          required: true,
        },
        {
          name: "content",
          description: "Content of the document",
          type: 3, // STRING
          required: true,
        },
        {
          name: "source",
          description: "Optional source link",
          type: 3, // STRING
          required: false,
        },
        {
          name: "tags",
          description: "Comma-separated tags",
          type: 3, // STRING
          required: false,
        },
      ],
      default_member_permissions: PermissionsBitField.Flags.Administrator,
      dm_permission: false,
      cooldown: 5,
    });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
async Execute(interaction: ChatInputCommandInteraction) {
    const titleRaw = interaction.options.getString("title", true);
    const contentRaw = interaction.options.getString("content", true);
    const sourceRaw = interaction.options.getString("source") ?? undefined;
    const tagsRaw = interaction.options.getString("tags") ?? "";
    const tags = tagsRaw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    await interaction.deferReply({ ephemeral: true });

    try {
      const title = InputValidator.sanitizePrompt(titleRaw, 200);
      const content = contentRaw.trim();
      if (!title) {
        await interaction.editReply(
          buildMessagePayload({
            tone: "error",
            title: "Invalid Title",
            body: "Title cannot be empty.",
          }),
        );
        return;
      }
      if (!content) {
        await interaction.editReply(
          buildMessagePayload({
            tone: "error",
            title: "Invalid Content",
            body: "Content cannot be empty.",
          }),
        );
        return;
      }

      let source: string | undefined;
      if (sourceRaw) {
        const validation = InputValidator.validateUrl(sourceRaw);
        if (!validation.valid) {
          await interaction.editReply(
            buildMessagePayload({
              tone: "error",
              title: "Invalid Source",
              body: validation.error ?? "Source must be a valid http/https URL.",
            }),
          );
          return;
        }
        source = sourceRaw;
      }

      await AiContextService.ingestDocument(title, content, source, tags);
      await AuditLog.log(
        interaction.user.id,
        "document_ingested",
        {
          title,
          source,
          tags,
          length: content.length,
        },
        interaction.guildId ?? undefined,
        interaction.channelId,
      );
      await interaction.editReply(
        buildMessagePayload({
          tone: "success",
          title: "Document Added",
          body: `Document "${title}" has been added successfully.`,
        }),
      );
    } catch (error) {
      logger.error("[AI] Document ingestion failed", error);
      await interaction.editReply(
        buildMessagePayload({
          tone: "error",
          title: "Document Add Failed",
          body: `Failed to add document: ${(error as Error).message}`,
        }),
      );
    }
  }
}
