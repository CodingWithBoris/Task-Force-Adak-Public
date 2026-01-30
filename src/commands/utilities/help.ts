import { CacheType, ChatInputCommandInteraction } from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import { buildHelpPage } from "../../utils/helpUtils";

export default class HelpCommand extends Command {
  constructor(client: CustomClient) {
    super(client, {
      name: "help",
      description: "Show a list of bot commands and how to use them.",
      category: Category.Utilities,
      default_member_permissions: 0 as unknown as bigint,
      dm_permission: false,
      cooldown: 3,
      options: [],
    });
  }

  public async Execute(interaction: ChatInputCommandInteraction<CacheType>) {
    const client = this.client as CustomClient;
    const { embed, components } = buildHelpPage(client, 0, interaction.user.id);

    await interaction.reply({
      embeds: [embed],
      components,
      ephemeral: true,
    });
  }
}
