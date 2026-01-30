import { ButtonInteraction } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import { buildHelpPage } from "../../utils/helpUtils";

export async function handleHelpButton(client: CustomClient, interaction: ButtonInteraction): Promise<void> {
  const [prefix, ownerId, pageStr, action] = interaction.customId.split(":");
  if (prefix !== "help_nav") {
    return;
  }

  if (ownerId !== interaction.user.id) {
    await interaction.reply({
      content: "Only the command requester can use these buttons.",
      ephemeral: true,
    });
    return;
  }

  const currentPage = Number(pageStr) || 0;

  if (action !== "next" && action !== "prev") {
    await interaction.reply({
      content: "That help action is no longer available.",
      ephemeral: true,
    });
    return;
  }

  const delta = action === "next" ? 1 : -1;
  const targetPage = currentPage + delta;
  const { embed, components } = buildHelpPage(client, targetPage, interaction.user.id);

  await interaction.update({ embeds: [embed], components });
}
