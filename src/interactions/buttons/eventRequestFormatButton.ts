/**
 * @file src/interactions/buttons/eventRequestFormatButton.ts
 * @description Defines interaction handling for event request format button, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { ButtonInteraction, MessageFlagsBitField } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import { startEventFormatWizard } from "../eventFormatWizard";

export const EVENT_REQUEST_FORMAT_BUTTON_ID = "event_request_format";

/**
 * @description Handles event request format button for interaction handling.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleEventRequestFormatButton(interaction: ButtonInteraction): Promise<void> {
  const client = interaction.client as CustomClient;
  const wizard = startEventFormatWizard(interaction.user.id, client.config, "request", {
    channelId: interaction.channelId ?? undefined,
  });
  await interaction.reply({
    flags: MessageFlagsBitField.Flags.IsComponentsV2,
    components: [wizard],
    ephemeral: true,
  });
}
