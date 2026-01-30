// src/interactions/buttons/infoButtons.ts
import { ButtonInteraction, ContainerBuilder, MessageFlagsBitField } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import { buildUnitsPanel } from "../components/info/unitsPanel";
import { buildRanksPanel } from "../components/info/ranksPanel";
import { openUniformPanel } from "./uniformButtons";
import { openEquipmentPanel, resolveEquipmentKeyByRoles } from "./equipmentButtons";
import logger from "../../utils/logger";
import { buildFeedbackPayload } from "../../utils/feedback";

type InfoBuilderResult = string | ContainerBuilder | Promise<string | ContainerBuilder>;

type InfoMessageBuilder = (client: CustomClient) => InfoBuilderResult;

const infoMessageMap: Record<string, InfoMessageBuilder> = {
  info_units: (client) => buildUnitsPanel(client.config),
  info_ranks: (client) => buildRanksPanel(client.config),
  // Add more entries (info_equipment, etc.) as you build additional info files.
};

export async function handleInfoButton(client: CustomClient, interaction: ButtonInteraction): Promise<void> {
  try {
    if (interaction.customId === "info_uniforms") {
      if (!interaction.deferred && !interaction.replied) {
        await interaction.deferReply({ ephemeral: true });
      }
      await openUniformPanel(client, interaction, { responseMode: "edit" });
      return;
    }
    if (interaction.customId === "info_equipment") {
      if (!interaction.deferred && !interaction.replied) {
        await interaction.deferReply({ ephemeral: true });
      }
      const autoKey = resolveEquipmentKeyByRoles(interaction, client.config.classRoles);
      await openEquipmentPanel(interaction, autoKey, "edit");
      return;
    }

    const builder = infoMessageMap[interaction.customId];
    if (!builder) {
      await interaction.reply({
        ...buildFeedbackPayload({
          tone: "error",
          title: "Panel Unavailable",
          body: "That information panel is not available yet.",
        }),
        ephemeral: true,
      });
      return;
    }

    const response = await builder(client);

    if (typeof response === "string") {
      await interaction.reply({
        ...buildFeedbackPayload({
          tone: "info",
          title: "Information",
          body: response,
        }),
        ephemeral: true,
      });
    } else {
      await interaction.reply({
        components: [response],
        flags: MessageFlagsBitField.Flags.IsComponentsV2,
        ephemeral: true,
      });
    }
  } catch (err) {
    logger.error("[InfoButton] Failed to handle info button", err);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        ...buildFeedbackPayload({
          tone: "error",
          title: "Panel Error",
          body: "Something went wrong while loading that panel.",
        }),
        ephemeral: true,
      });
    }
  }
}
