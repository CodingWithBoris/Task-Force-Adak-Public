/**
 * @file src/interactions/buttons/helpButtons.ts
 * @description Defines interaction handling for help buttons, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { ButtonInteraction } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import { buildHelpPage, getHelpSessionFilters } from "../../utils/helpUtils";

/**
 * @description Handles help button for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleHelpButton(client: CustomClient, interaction: ButtonInteraction): Promise<void> {
  const [prefix, ownerId, sessionId, pageStr, action] = interaction.customId.split(":");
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

  const filters = getHelpSessionFilters(interaction.user.id, sessionId);
  if (!filters) {
    await interaction.reply({
      content: "That help session expired. Run /help again.",
      ephemeral: true,
    });
    return;
  }

  const delta = action === "next" ? 1 : -1;
  const targetPage = currentPage + delta;
  const { embed, components } = buildHelpPage(
    client,
    targetPage,
    interaction.user.id,
    sessionId,
    filters
  );

  await interaction.update({ embeds: [embed], components });
}
