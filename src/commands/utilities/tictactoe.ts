/**
 * @file src/commands/utilities/tictactoe.ts
 * @description Implements the tictactoe command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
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
import { isAnyColorBlindModeEnabled } from "../../utils/gamePreferences";
import {
  buildTicTacToeComponents,
  buildTicTacToeContent,
  createTicTacToeSession,
  setTicTacToeSessionMessage,
} from "../../utils/ticTacToe";

export default class TicTacToeCommand extends Command {
  /**
 * @description Initializes TicTacToeCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "tictactoe",
      description: "Start a tic-tac-toe game with another player.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ViewChannel,
      dm_permission: false,
      cooldown: 3,
      options: [
        {
          name: "opponent",
          description: "Optional opponent. Leave empty to let someone join as O.",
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
        content: "You cannot start a tic-tac-toe game against a bot.",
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

    const session = createTicTacToeSession(
      interaction.guildId,
      interaction.channelId,
      interaction.user.id,
      opponent?.id ?? null
    );
    const colorBlindMode = await isAnyColorBlindModeEnabled(
      [interaction.user.id, opponent?.id ?? ""].filter(Boolean),
    );

    await interaction.reply({
      content: buildTicTacToeContent(session),
      components: buildTicTacToeComponents(session, colorBlindMode),
    });

    const reply = await interaction.fetchReply();
    setTicTacToeSessionMessage(session.id, reply.id);
  }
}
