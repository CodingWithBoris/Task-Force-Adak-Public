/**
 * @file src/commands/utilities/idle.ts
 * @description Implements the idle command flow, including interaction parsing, session initialization, and response handling.
 */
import {
  CacheType,
  ChatInputCommandInteraction,
  GuildMember,
  MessageFlagsBitField,
  PermissionFlagsBits,
} from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import {
  buildIdlePanelRender,
  createIdlePanelSession,
  setIdlePanelSessionMessage,
} from "../../utils/idlePanel";

export default class IdleCommand extends Command {
  /**
   * @description Initializes IdleCommand with dependencies required for command processing.
   * @param client - Input client required to run this routine.
   */
  constructor(client: CustomClient) {
    super(client, {
      name: "idle",
      description: "Play the TF-A idle progression game tied to your server activity.",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ViewChannel,
      dm_permission: false,
      cooldown: 2,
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

    const session = createIdlePanelSession(
      interaction.guildId,
      interaction.channelId,
      interaction.user.id,
    );
    const render = await buildIdlePanelRender(session, {
      guildName: interaction.guild?.name ?? "Server",
      runtime: {
        guildPremiumTier: interaction.guild?.premiumTier ?? 0,
        guildBoostCount: interaction.guild?.premiumSubscriptionCount ?? 0,
        isServerBooster:
          interaction.member instanceof GuildMember
            ? Boolean(interaction.member.premiumSince)
            : false,
      },
    });

    await interaction.reply({
      components: render.components,
      flags:
        MessageFlagsBitField.Flags.Ephemeral |
        MessageFlagsBitField.Flags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });

    const reply = await interaction.fetchReply();
    setIdlePanelSessionMessage(session.id, reply.id);
  }
}
