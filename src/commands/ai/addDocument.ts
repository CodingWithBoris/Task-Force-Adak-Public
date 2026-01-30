// src/commands/ai/addDocument.ts
import { ChatInputCommandInteraction, PermissionsBitField } from "discord.js";
import Command from "../../base/classes/Command";
import Category from "../../base/enums/Category";
import AiContextService from "../../ai/services/AiContextService";
import { buildFeedbackPayload } from "../../utils/feedback";

export default class AddAiDocumentCommand extends Command {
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

  async Execute(interaction: ChatInputCommandInteraction) {
    const title = interaction.options.getString("title", true);
    const content = interaction.options.getString("content", true);
    const source = interaction.options.getString("source") ?? undefined;
    const tagsRaw = interaction.options.getString("tags") ?? "";
    const tags = tagsRaw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    await interaction.deferReply({ ephemeral: true });

    try {
      await AiContextService.ingestDocument(title, content, source, tags);
      await interaction.editReply(
        buildFeedbackPayload({
          tone: "success",
          title: "Document Added",
          body: `Document "${title}" has been added successfully.`,
        }),
      );
    } catch (error) {
      console.error(error);
      await interaction.editReply(
        buildFeedbackPayload({
          tone: "error",
          title: "Document Add Failed",
          body: `Failed to add document: ${(error as Error).message}`,
        }),
      );
    }
  }
}
