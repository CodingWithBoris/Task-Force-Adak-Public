/**
 * @file src/interactions/buttons/infoButtons.ts
 * @description Defines interaction handling for info buttons, mapping Discord component/modal/select behavior to TF-A business actions.
 */
// src/interactions/buttons/infoButtons.ts
import { ButtonInteraction, ContainerBuilder, MessageFlagsBitField } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import { buildCompanyPlatoonsPanel, buildUnitsPanel } from "../components/info/unitsPanel";
import { buildRanksPanel } from "../components/info/ranksPanel";
import { buildPrivateServerPanel } from "../components/info/privateServerPanel";
import { openUniformPanel } from "./uniformButtons";
import { openEquipmentPanel, resolveEquipmentKeyByRoles } from "./equipmentButtons";
import logger from "../../utils/logger";
import { buildMessagePayload } from "../../utils/messages";

type InfoBuilderResult = string | ContainerBuilder | Promise<string | ContainerBuilder>;

type InfoMessageBuilder = (client: CustomClient) => InfoBuilderResult;

const infoMessageMap: Record<string, InfoMessageBuilder> = {
  info_units: (client) => buildUnitsPanel(client.config),
  info_ranks: (client) => buildRanksPanel(client.config),
  info_private_server: () => buildPrivateServerPanel(),
  // Add more entries (info_equipment, etc.) as you build additional info files.
};

/**
 * @description Handles info button for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleInfoButton(client: CustomClient, interaction: ButtonInteraction): Promise<void> {
  try {
    const isEphemeralSource = interaction.message?.flags?.has(MessageFlagsBitField.Flags.Ephemeral);

        /**
 * @description Handles with info for interaction handling.
 * @param response - Input response required to run this routine.
 * @param title - Input title required to run this routine.
 * @returns Resolves when the routine has finished.
 */
const respondWithInfo = async (response: string | ContainerBuilder, title: string) => {
      if (typeof response === "string") {
        const payload = buildMessagePayload({
          tone: "info",
          title,
          body: response,
        });
        if (isEphemeralSource) {
          if (!interaction.deferred && !interaction.replied) {
            await interaction.update({ content: payload.content, components: payload.components ?? [] });
          } else {
            await interaction.editReply(payload);
          }
        } else {
          await interaction.reply({ ...payload, ephemeral: true });
        }
        return;
      }

      if (isEphemeralSource) {
        if (!interaction.deferred && !interaction.replied) {
          await interaction.update({ components: [response] });
        } else {
          await interaction.editReply({
            components: [response],
            flags: MessageFlagsBitField.Flags.IsComponentsV2,
          });
        }
        return;
      }

      await interaction.reply({
        components: [response],
        flags: MessageFlagsBitField.Flags.IsComponentsV2,
        ephemeral: true,
      });
    };

    if (interaction.customId === "info_units") {
      const response = await buildUnitsPanel(client.config);
      await respondWithInfo(response, "Information");
      return;
    }

    if (interaction.customId.startsWith("info_units_platoons:")) {
      const companyKey = interaction.customId.split(":")[1] ?? "";
      const response = buildCompanyPlatoonsPanel(client.config, companyKey);
      await respondWithInfo(response, "Platoons");
      return;
    }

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
        ...buildMessagePayload({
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
        ...buildMessagePayload({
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
        ...buildMessagePayload({
          tone: "error",
          title: "Panel Error",
          body: "Something went wrong while loading that panel.",
        }),
        ephemeral: true,
      });
    }
  }
}
