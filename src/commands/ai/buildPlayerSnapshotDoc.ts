/**
 * @file src/commands/ai/buildPlayerSnapshotDoc.ts
 * @description Implements the build player snapshot doc command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ApplicationCommandOptionType,
  ChatInputCommandInteraction,
  PermissionsBitField,
} from "discord.js";
import Command from "../../base/classes/Command";
import Category from "../../base/enums/Category";
import AiContextService from "../../ai/services/AiContextService";
import AiPlayerSnapshotService from "../../ai/services/AiPlayerSnapshotService";
import { buildMessagePayload } from "../../utils/messages";
import { InputValidator } from "../../utils/InputValidator";
import AuditLog from "../../utils/AuditLog";
import logger from "../../utils/logger";

export default class BuildPlayerSnapshotDocCommand extends Command {
    /**
 * @description Initializes BuildPlayerSnapshotDocCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: any) {
    super(client, {
      name: "buildplayerdoc",
      description: "Generate or refresh the AI player snapshot document from live schemas",
      category: Category.Utilities,
      options: [
        {
          name: "title",
          description: "Optional title override for the generated AI document",
          type: ApplicationCommandOptionType.String,
          required: false,
        },
      ],
      default_member_permissions: PermissionsBitField.Flags.Administrator,
      dm_permission: false,
      cooldown: 10,
    });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
async Execute(interaction: ChatInputCommandInteraction): Promise<void> {
    if (!interaction.guildId) {
      await interaction.reply(
        buildMessagePayload({
          tone: "error",
          title: "Guild Required",
          body: "This command can only run in a server.",
        }),
      );
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      const snapshot = await AiPlayerSnapshotService.buildSnapshot(
        interaction.guildId,
        this.client.config.eventQuota?.weekStartsOn === "sunday" ? "sunday" : "monday",
      );

      const titleOverrideRaw = interaction.options.getString("title");
      const titleOverride = titleOverrideRaw
        ? InputValidator.sanitizePrompt(titleOverrideRaw, 200)
        : "";
      const title = titleOverride || snapshot.title;

      const chunkCount = await AiContextService.replaceDocumentBySource(
        title,
        snapshot.content,
        snapshot.source,
        snapshot.tags,
      );

      await AuditLog.log(
        interaction.user.id,
        "admin_action",
        {
          actionType: "ai_player_snapshot_doc_built",
          title,
          source: snapshot.source,
          playerCount: snapshot.playerCount,
          chunkCount,
          tags: snapshot.tags,
        },
        interaction.guildId ?? undefined,
        interaction.channelId,
      );

      await interaction.editReply(
        buildMessagePayload({
          tone: "success",
          title: "Player Snapshot Document Updated",
          body: [
            `Title: ${title}`,
            `Players included: ${snapshot.playerCount}`,
            `AI chunks stored: ${chunkCount}`,
            `Source: ${snapshot.source}`,
          ].join("\n"),
        }),
      );
    } catch (error) {
      logger.error("[AI] Failed to build player snapshot document", error);
      await interaction.editReply(
        buildMessagePayload({
          tone: "error",
          title: "Player Snapshot Failed",
          body: `Failed to generate player snapshot document: ${(error as Error).message}`,
        }),
      );
    }
  }
}
