/**
 * @file src/commands/utilities/hangman.ts
 * @description Implements the hangman command flow, including interaction parsing, validation, and response handling.
 */
import {
  CacheType,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import {
  buildHangmanComponents,
  buildHangmanContent,
  createHangmanSession,
  setHangmanSessionMessage,
} from "../../utils/hangman";

export default class HangmanCommand extends Command {
  /**
   * @description Initializes HangmanCommand with dependencies required for command processing.
   * @param client - Input client required to run this routine.
   */
  constructor(client: CustomClient) {
    super(client, {
      name: "hangman",
      description: "Start a Hangman game.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ViewChannel,
      dm_permission: false,
      cooldown: 3,
      options: [],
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

    const session = createHangmanSession(
      interaction.guildId,
      interaction.channelId,
      interaction.user.id,
    );

    await interaction.reply({
      content: buildHangmanContent(session),
      components: buildHangmanComponents(session),
      allowedMentions: { parse: [] },
    });

    const reply = await interaction.fetchReply();
    setHangmanSessionMessage(session.id, reply.id);
  }
}
