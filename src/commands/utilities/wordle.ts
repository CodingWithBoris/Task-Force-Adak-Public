/**
 * @file src/commands/utilities/wordle.ts
 * @description Implements the wordle command flow, including interaction parsing, validation, and response handling.
 */
import {
  CacheType,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import { isColorBlindModeEnabled } from "../../utils/gamePreferences";
import {
  buildWordleBoardAttachment,
  buildWordleComponents,
  buildWordleContent,
  createWordleSession,
  setWordleSessionMessage,
} from "../../utils/wordle";

export default class WordleCommand extends Command {
  /**
   * @description Initializes WordleCommand with dependencies required for command processing.
   * @param client - Input client required to run this routine.
   */
  constructor(client: CustomClient) {
    super(client, {
      name: "wordle",
      description: "Start a Wordle-style game.",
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

    const session = createWordleSession(
      interaction.guildId,
      interaction.channelId,
      interaction.user.id,
    );
    const colorBlindMode = await isColorBlindModeEnabled(interaction.user.id);

    await interaction.reply({
      content: buildWordleContent(session),
      components: buildWordleComponents(session),
      files: [buildWordleBoardAttachment(session, colorBlindMode)],
      allowedMentions: { parse: [] },
    });

    const reply = await interaction.fetchReply();
    setWordleSessionMessage(session.id, reply.id);
  }
}
