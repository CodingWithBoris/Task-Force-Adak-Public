/**
 * @file src/commands/utilities/chess.ts
 * @description Implements the chess command flow, including interaction parsing, validation, and response handling.
 */
import {
  ApplicationCommandOptionType,
  CacheType,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import {
  buildChessBoardAttachment,
  buildChessComponents,
  buildChessContent,
  createChessSession,
  setChessSessionMessage,
} from "../../utils/chess";

export default class ChessCommand extends Command {
  /**
   * @description Initializes ChessCommand with dependencies required for command processing.
   * @param client - Input client required to run this routine.
   */
  constructor(client: CustomClient) {
    super(client, {
      name: "chess",
      description: "Start a chess game with another player.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ViewChannel,
      dm_permission: false,
      cooldown: 3,
      options: [
        {
          name: "opponent",
          description: "Optional opponent. Leave empty to allow someone to join as Black.",
          type: ApplicationCommandOptionType.User,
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
  public async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    if (!interaction.guildId) {
      await interaction.reply({
        content: "This command can only be used in a server.",
        ephemeral: true,
      });
      return;
    }

    const opponent = interaction.options.getUser("opponent");
    if (opponent?.bot) {
      await interaction.reply({
        content: "You cannot start a chess game against a bot.",
        ephemeral: true,
      });
      return;
    }

    if (opponent && opponent.id === interaction.user.id) {
      await interaction.reply({
        content: "Pick another user as your opponent.",
        ephemeral: true,
      });
      return;
    }

    const session = createChessSession(
      interaction.guildId,
      interaction.channelId,
      interaction.user.id,
      opponent?.id ?? null,
    );

    await interaction.reply({
      content: buildChessContent(session),
      components: buildChessComponents(session),
      files: [buildChessBoardAttachment(session)],
      allowedMentions: { parse: [] },
    });

    const reply = await interaction.fetchReply();
    setChessSessionMessage(session.id, reply.id);
  }
}
