/**
 * @file src/events/client/OfficerDocumentsPoster.ts
 * @description Handles the officer documents poster event pipeline for client-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import Event from "../../base/classes/Event";
import { Events, TextChannel, MessageFlagsBitField } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";
import {
  buildOfficerDocumentsHome,
  OFFICER_DOC_HEADER_IMAGE_URL,
} from "../../utils/officerDocuments";

const DEFAULT_CHANNEL_ID = "1461687028939751584";

export default class OfficerDocumentsPoster extends Event {
    /**
 * @description Initializes OfficerDocumentsPoster with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.ClientReady,
      description: "Posts the Officer Documents panel.",
      once: true,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @returns Resolves when the routine has finished.
 */
public async Execute() {
    try {
      const client = this.client as CustomClient;
      const cfg = client.config;

      const channelId = cfg.officerDocumentsChannelId ?? DEFAULT_CHANNEL_ID;
      if (!channelId) {
        logger.warn("[OfficerDocumentsPoster] officerDocumentsChannelId not set - skipping.");
        return;
      }

      const guild = await client.guilds.fetch(cfg.guildId).catch(() => null);
      if (!guild) {
        logger.warn("[OfficerDocumentsPoster] Could not fetch guild - skipping.");
        return;
      }

      const chan = await guild.channels.fetch(channelId);
      if (!chan) {
        logger.warn(`[OfficerDocumentsPoster] Channel ${channelId} not found - skipping.`);
        return;
      }

      if (!chan.isTextBased()) {
        logger.warn(`[OfficerDocumentsPoster] Channel ${channelId} is not text based - skipping.`);
        return;
      }

      const textChan = chan as TextChannel;
      const lastMsg = await textChan.messages.fetch({ limit: 1 }).catch(() => null);
      if (lastMsg && lastMsg.size > 0) {
        logger.info("[OfficerDocumentsPoster] Channel not empty - skipping.");
        return;
      }
      const container = buildOfficerDocumentsHome();

      await textChan.send({
        flags: MessageFlagsBitField.Flags.IsComponentsV2,
        components: [container],
      });

      if (OFFICER_DOC_HEADER_IMAGE_URL.includes("placeholder")) {
        logger.warn("[OfficerDocumentsPoster] Update OFFICER_DOC_HEADER_IMAGE_URL for a custom banner.");
      }
      logger.info("[OfficerDocumentsPoster] Officer Documents panel posted.");
    } catch (err) {
      logger.error("[OfficerDocumentsPoster] Failed to post panel", err);
    }
  }
}
