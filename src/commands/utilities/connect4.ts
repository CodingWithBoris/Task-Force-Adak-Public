/**
 * @file src/commands/utilities/connect4.ts
 * @description Implements the connect4 command flow, including interaction parsing, validation, and response handling.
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
  buildConnect4BoardAttachment,
  buildConnect4Components,
  buildConnect4Content,
  createConnect4Session,
  setConnect4SessionMessage,
} from "../../utils/connect4";

export default class Connect4Command extends Command {
    /**
 * @description Initializes Connect4Command with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "connect4",
      description: "Start a Connect 4 game with another player.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ViewChannel,
      dm_permission: false,
      cooldown: 3,
      options: [
        {
          name: "opponent",
          description: "Optional opponent. Leave empty to let someone join as blue.",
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
        content: "You cannot start a Connect 4 game against a bot.",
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

    const session = createConnect4Session(
      interaction.guildId,
      interaction.channelId,
      interaction.user.id,
      opponent?.id ?? null,
    );
    const colorBlindMode = await isAnyColorBlindModeEnabled(
      [interaction.user.id, opponent?.id ?? ""].filter(Boolean),
    );

    await interaction.reply({
      content: buildConnect4Content(session, colorBlindMode),
      components: buildConnect4Components(session),
      files: [buildConnect4BoardAttachment(session, colorBlindMode)],
      allowedMentions: { parse: [] },
    });

    const reply = await interaction.fetchReply();
    setConnect4SessionMessage(session.id, reply.id);
  }
}
