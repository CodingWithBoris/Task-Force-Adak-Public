/**
 * @file src/interactions/buttons/eventButtons.ts
 * @description Defines interaction handling for event buttons, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { ButtonInteraction, GuildMember, MessageFlagsBitField } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import { buildEventRulesPanel } from "../components/events/eventPanels";
import { getFormatKind } from "../components/events/eventPanelTemplates";
import { startEventFormatWizard } from "../eventFormatWizard";
import { getNcoAndAboveRoleIds } from "../../utils/roleHelpers";
import logger from "../../utils/logger";
import { buildMessagePayload } from "../../utils/messages";

type EventPanelAction = "format" | "rules";

export const EVENT_PANEL_PREFIX = "event_panel";

const BUILDERS: Record<Exclude<EventPanelAction, "format">, (channelKey: string) => ReturnType<typeof buildEventRulesPanel>> = {
  rules: buildEventRulesPanel,
};

/**
 * @description Handles event panel button for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleEventPanelButton(client: CustomClient, interaction: ButtonInteraction): Promise<void> {
  const [prefix, action, channelKey] = interaction.customId.split(":") as [string, EventPanelAction | undefined, string | undefined];
  if (prefix !== EVENT_PANEL_PREFIX || !action || !channelKey) {
    return;
  }

  try {
    if (action === "format") {
      const guild = interaction.guild;
      if (!guild) {
        await interaction.reply({
          ...buildMessagePayload({
            tone: "error",
            title: "Guild Required",
            body: "This button can only be used inside the server.",
          }),
          ephemeral: true,
        });
        return;
      }

      const member =
        interaction.member instanceof GuildMember
          ? interaction.member
          : await guild.members.fetch(interaction.user.id);

      const allowedRoles = new Set(getNcoAndAboveRoleIds(client.config));
      const hasRole = member.roles.cache.some((role) => allowedRoles.has(role.id));

      if (!hasRole) {
        await interaction.reply({
          ...buildMessagePayload({
            tone: "error",
            title: "Permission Required",
            body: "Only NCOs or higher can open the posting format.",
          }),
          ephemeral: true,
        });
        return;
      }
    }

    if (action === "format") {
      const formatKind = getFormatKind(channelKey);
      const wizard = startEventFormatWizard(interaction.user.id, client.config, formatKind, {
        channelKey,
        channelId: interaction.channelId ?? undefined,
      });
      await interaction.reply({
        flags: MessageFlagsBitField.Flags.IsComponentsV2,
        components: [wizard],
        ephemeral: true,
      });
      return;
    }

    const builder = BUILDERS[action];
    if (!builder) {
      await interaction.reply({
        ...buildMessagePayload({
          tone: "error",
          title: "Panel Unavailable",
          body: "That panel has not been configured yet.",
        }),
        ephemeral: true,
      });
      return;
    }

    const panel = builder(channelKey);

    await interaction.reply({
      flags: MessageFlagsBitField.Flags.IsComponentsV2,
      components: [panel],
      ephemeral: true,
    });
  } catch (err) {
    logger.error("[EventPanelButton] Failed to handle button", err);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        ...buildMessagePayload({
          tone: "error",
          title: "Panel Error",
          body: "Something went wrong while building that panel.",
        }),
        ephemeral: true,
      });
    }
  }
}
