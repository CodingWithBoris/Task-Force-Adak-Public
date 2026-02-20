/**
 * @file src/events/client/EventRequestPanelPoster.ts
 * @description Handles the event request panel poster event pipeline for client-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import {
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  Events,
  MessageFlagsBitField,
  SectionBuilder,
  TextChannel,
  TextDisplayBuilder,
} from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import { EVENT_REQUEST_FORMAT_BUTTON_ID } from "../../interactions/buttons/eventRequestFormatButton";
import logger from "../../utils/logger";

/**
 * @description Builds event request container for event handling.
 * @returns Returns the computed result for this routine.
 */
function buildEventRequestContainer(): ContainerBuilder {
  const title = new TextDisplayBuilder().setContent("# Event Request Panel");
  const intro = new TextDisplayBuilder().setContent(
    "-# Use the quick fill to propose drills, trainings, or special events.\n-# Pick type/genre/strictness and set a preferred time.\n-# Staff will review and follow up in-thread if more info is needed.",
  );

  const button = new ButtonBuilder()
    .setCustomId(EVENT_REQUEST_FORMAT_BUTTON_ID)
    .setLabel("Request Format")
    .setStyle(ButtonStyle.Secondary);

  const section = new SectionBuilder().addTextDisplayComponents(title).addTextDisplayComponents(intro).setButtonAccessory(button);
  const container = new ContainerBuilder().addSectionComponents(section);
  return container;
}

export default class EventRequestPanelPoster extends Event {
    /**
 * @description Initializes EventRequestPanelPoster with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.ClientReady,
      description: "Posts and maintains the Event Request sticky panel.",
      once: true,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @returns Completes after applying side effects for this routine.
 */
public async Execute(): Promise<void> {
    const cfg = (this.client as CustomClient).config;
    const channelId = cfg.eventRequestChannelId;
    if (!channelId) {
      logger.warn("[EventRequestPanelPoster] eventRequestChannelId missing in config. Skipping sticky panel.");
      return;
    }

    const client = this.client as CustomClient;
    try {
      const guild = await client.guilds.fetch(cfg.guildId).catch(() => null);
      if (!guild) {
        logger.warn("[EventRequestPanelPoster] Could not fetch guild to validate channel access.");
        return;
      }
      const channel = await guild.channels.fetch(channelId);
      if (!channel || !channel.isTextBased()) {
        logger.warn("[EventRequestPanelPoster] Configured event request channel is missing or not text-based.");
        return;
      }
      const textChannel = channel as TextChannel;

            /**
 * @description Handles logic for event handling.
 * @param message - Input message required to run this routine.
 * @returns Returns the computed result for this routine.
 */
const matcher = (message: any) => {
        if (message.author.id !== this.client.user?.id) return false;
        const rows = message.components as any[];
        return rows.some((row) =>
          (row.components ?? []).some((component: any) => component.customId === EVENT_REQUEST_FORMAT_BUTTON_ID),
        );
      };

      const recent = await textChannel.messages.fetch({ limit: 25 }).catch(() => null);
      const existing = recent?.find((msg) => matcher(msg));

            /**
 * @description Creates payload for event handling.
 * @returns Returns the computed result for this routine.
 */
const createPayload = () => ({
        flags: MessageFlagsBitField.Flags.IsComponentsV2,
        components: [buildEventRequestContainer()],
      }) as const;

      if (existing) {
        await client.stickyMessages.register(channelId, createPayload, {
          detector: matcher,
          initialMessageId: existing.id,
          purgeBeforePost: true,
        });
        logger.info("[EventRequestPanelPoster] Sticky event request panel already existed; linked to existing message.");
      } else {
        const sent = await textChannel.send(createPayload());
        await client.stickyMessages.register(channelId, createPayload, {
          detector: matcher,
          initialMessageId: sent.id,
          purgeBeforePost: true,
        });
        logger.info("[EventRequestPanelPoster] Sticky event request panel created and registered.");
      }
    } catch (err) {
      logger.error("[EventRequestPanelPoster] Failed to register sticky message", err);
    }
  }
}
