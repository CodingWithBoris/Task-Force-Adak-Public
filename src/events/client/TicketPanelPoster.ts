/**
 * @file src/events/client/TicketPanelPoster.ts
 * @description Handles the ticket panel poster event pipeline for client-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { ThumbnailBuilder } from '@discordjs/builders';
// src/events/client/TicketPanelPoster.ts
import Event from "../../base/classes/Event";
import { Events, ActionRowBuilder, StringSelectMenuBuilder, TextChannel, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MessageFlagsBitField, MediaGalleryBuilder, MediaGalleryItemBuilder, SectionBuilder } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";

export default class TicketPanelPoster extends Event {
    /**
 * @description Initializes TicketPanelPoster with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.ClientReady,
      description: "Posts the ticket select panel to the support channel (separate from Ready.ts).",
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

      const supportChannelId = cfg.supportChannelId;
      if (!supportChannelId) {
        logger.warn("[TicketPanelPoster] supportChannelId not set in config — skipping ticket panel post.");
        return;
      }

      const guild = await client.guilds.fetch(cfg.guildId).catch(() => null);
      if (!guild) {
        logger.warn("[TicketPanelPoster] Could not fetch guild — skipping ticket panel post.");
        return;
      }

      const chan = await guild.channels.fetch(supportChannelId);
      if (!chan) {
        logger.warn(`[TicketPanelPoster] Support channel ${supportChannelId} not found — skipping ticket panel post.`);
        return;
      }

      if (!chan.isTextBased()) {
        logger.warn(`[TicketPanelPoster] Support channel ${supportChannelId} is not a text channel — skipping ticket panel post.`);
        return;
      }

      const textChan = chan as TextChannel;

      // Look through recent messages for an existing ticket_select component
        // Only post if the channel is empty
        const lastMsg = await textChan.messages.fetch({ limit: 1 }).catch(() => null);
        if (lastMsg && lastMsg.size > 0) {
            logger.info("[TicketPanelPoster] Channel not empty — skipping ticket panel post.");
            return;
        }


        // Build the ticket select menu
      const select = new StringSelectMenuBuilder()
        .setCustomId("ticket_select")
        .setPlaceholder("Select a reason to open a ticket")
        .addOptions(
          { label: "Faction Alliance", value: "factionalliance", description: "Request to ally or affiliate with TF-A." },
          { label: "Reporting a member?", value: "discordMod", description: "Moderation issue in Discord" },
          { label: "Bot issue", value: "developer1", description: "The bot died or something went wrong" },
          { label: "Discord issue", value: "developer2", description: "Something went wrong on discord itself" },
          { label: "Appeal a punishment", value: "appeal", description: "Ban, mute, or warning appeal" },
          { label: "Other", value: "other", description: "Something else" }
        );
      const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select);
      
      const ticketTitle = new TextDisplayBuilder().setContent("# Ticket Support")
      
      const ticketDescription = new TextDisplayBuilder().setContent("Welcome to our custom ticket support! If you need assistance, please select the appropriate reason from the dropdown menu below to open a ticket. Our support team will be with you shortly.");
      
        const TicketThumbnail = new ThumbnailBuilder().setURL(
          "https://cdn.discordapp.com/attachments/1406991367179079683/1439381524414726336/Task-force_Adak.png?ex=691a5001&is=6918fe81&hm=60e686a07302aa20170d3cd9b30380170d7c39dbc87df4c68c2be920c7abe911&"
        );

      const ticketSection = new SectionBuilder()
        .addTextDisplayComponents(ticketTitle)
        .addTextDisplayComponents(ticketDescription)
        .setThumbnailAccessory(TicketThumbnail);
      
      const ticketBanner = new MediaGalleryItemBuilder()
        .setURL(
          "https://cdn.discordapp.com/attachments/1406991367179079683/1439381886332965056/INFORMATION.png?ex=691a5058&is=6918fed8&hm=19baae4dd4a560c29e2b29e8cff015fc2022b4e48fd874cf0699cdf05ec1ec0d"
        )
        .setDescription("Support Tickets");
      const headerImage = new MediaGalleryBuilder().addItems(ticketBanner)
      const separator = new SeparatorBuilder().setDivider(true).setSpacing(1);
      const bigseparator = new SeparatorBuilder().setDivider(true).setSpacing(2);

      const v2Flag = MessageFlagsBitField.Flags.IsComponentsV2;

      const TicketContainer = new ContainerBuilder()
        .addMediaGalleryComponents(headerImage)
        .addSeparatorComponents(bigseparator)
        .addSectionComponents(ticketSection)
        .addSeparatorComponents(separator)
        .addActionRowComponents(row);

      await textChan.send({
        flags: v2Flag,
        components: [TicketContainer],
      });

      logger.info("[TicketPanelPoster] Ticket panel posted to support channel.");
    } catch (err) {
      logger.error("[TicketPanelPoster] Error while attempting to post ticket panel", err);
    }
  }
}
