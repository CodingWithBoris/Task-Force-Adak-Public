/**
 * @file src/events/client/EventChannelPoster.ts
 * @description Handles the event channel poster event pipeline for client-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import Event from "../../base/classes/Event";
import { Events, MessageFlagsBitField, TextChannel } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import { buildEventChannelHub } from "../../interactions/components/events/eventPanels";
import { EVENT_PANEL_PREFIX } from "../../interactions/buttons/eventButtons";
import logger from "../../utils/logger";

export default class EventChannelPoster extends Event {
    /**
 * @description Initializes EventChannelPoster with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.ClientReady,
      description: "Posts Components V2 panels into configured event channels.",
      once: true,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @returns Resolves when the routine has finished.
 */
public async Execute() {
    const client = this.client as CustomClient;
    const cfg = client.config;

    const eventChannels = cfg.eventChannels;
    if (!eventChannels || Object.keys(eventChannels).length === 0) {
      logger.warn("[EventChannelPoster] No event channels configured - skipping.");
      return;
    }

    const guild = await client.guilds.fetch(cfg.guildId).catch(() => null);
    if (!guild) {
      logger.warn("[EventChannelPoster] Could not fetch guild - skipping event panels.");
      return;
    }

    for (const [channelKey, channelId] of Object.entries(eventChannels)) {
      if (!channelId) continue;

      try {
        const chan = await guild.channels.fetch(channelId);
        if (!chan) {
          logger.warn(`[EventChannelPoster] Channel ${channelId} not found for key ${channelKey}.`);
          continue;
        }

        if (!chan.isTextBased()) {
          logger.warn(`[EventChannelPoster] Channel ${channelId} (${channelKey}) is not text based.`);
          continue;
        }

        const textChannel = chan as TextChannel;
        const recent = await textChannel.messages.fetch({ limit: 25 }).catch(() => null);
        const alreadyHasPanel =
          recent?.some((msg) => msg.author?.id === client.user?.id && msg.flags.has(MessageFlagsBitField.Flags.IsComponentsV2)) ?? false;

        if (alreadyHasPanel) {
          logger.info(`[EventChannelPoster] Panel already present in ${channelKey} (${channelId}).`);
          continue;
        }

        const panel = buildEventChannelHub(channelKey, {
          format: `${EVENT_PANEL_PREFIX}:format:${channelKey}`,
          rules: `${EVENT_PANEL_PREFIX}:rules:${channelKey}`,
        });

        await textChannel.send({
          flags: MessageFlagsBitField.Flags.IsComponentsV2,
          components: [panel],
        });

        logger.info(`[EventChannelPoster] Posted event panel to ${channelKey} (${channelId}).`);
      } catch (err) {
        logger.error(`[EventChannelPoster] Failed to process channel ${channelKey} (${channelId})`, err);
      }
    }
  }
}
