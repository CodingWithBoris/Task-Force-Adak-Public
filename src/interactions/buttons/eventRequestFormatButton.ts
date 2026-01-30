import { ButtonInteraction } from "discord.js";

export const EVENT_REQUEST_FORMAT_BUTTON_ID = "event_request_format";
const REQUEST_TEMPLATE = "```Event:\nTime:\nExtra Notes: (why do you want this event or do you have any special ideas for an event)\n```";

export async function handleEventRequestFormatButton(interaction: ButtonInteraction): Promise<void> {
  await interaction.reply({
    content: REQUEST_TEMPLATE,
    ephemeral: true,
  });
}
