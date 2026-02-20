/**
 * @file src/events/client/InformationPoster.ts
 * @description Handles the information poster event pipeline for client-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
// src/events/client/InformationPoster.ts
import Event from "../../base/classes/Event";
import {
  Events,
  TextChannel,
  MessageFlagsBitField,
  ContainerBuilder,
  TextDisplayBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SectionBuilder,
  ThumbnailBuilder,
  SeparatorBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
} from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";

export default class InformationPoster extends Event {
    /**
 * @description Initializes InformationPoster with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.ClientReady,
      description: "Posts the informational overview panel to the configured information channel.",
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

      const informationChannelId = cfg.informationChannelId;
      if (!informationChannelId) {
        logger.warn("[InformationPoster] informationChannelId not set in config - skipping information post.");
        return;
      }

      const guild = await client.guilds.fetch(cfg.guildId).catch(() => null);
      if (!guild) {
        logger.warn("[InformationPoster] Could not fetch guild - skipping information post.");
        return;
      }

      const chan = await guild.channels.fetch(informationChannelId);
      if (!chan) {
        logger.warn(`[InformationPoster] Information channel ${informationChannelId} not found - skipping information post.`);
        return;
      }

      if (!chan.isTextBased()) {
        logger.warn(`[InformationPoster] Information channel ${informationChannelId} is not a text channel - skipping information post.`);
        return;
      }

      const textChan = chan as TextChannel;

      const lastMsg = await textChan.messages.fetch({ limit: 1 }).catch(() => null);
      if (lastMsg && lastMsg.size > 0) {
            logger.info("[InformationPoster] Channel not empty - skipping information post.");
            return;
        }

      const headerItem = new MediaGalleryItemBuilder()
        .setURL(
          "https://cdn.discordapp.com/attachments/1406991367179079683/1439559966083125321/INFORMATION_2.png?ex=691af631&is=6919a4b1&hm=f80bf93ac053906ff155daccd73125dba2000cf9edb3537e41513b6b9e8a4170&"
        )
        .setDescription("Information Hub");
      const headerGallery = new MediaGalleryBuilder().addItems(headerItem);

      const thumbnail = new ThumbnailBuilder().setURL(
        "https://cdn.discordapp.com/attachments/1406991367179079683/1439381524414726336/Task-force_Adak.png?ex=691a5001&is=6918fe81&hm=60e686a07302aa20170d3cd9b30380170d7c39dbc87df4c68c2be920c7abe911&",
      );

      const infoTitle = new TextDisplayBuilder().setContent("# Information");
      const infoIntro = new TextDisplayBuilder().setContent(
        "Welcome to the information webhook. Here you will find the details needed to understand what we do within the TF-A plus extra context you may find useful.",
      );

      const unitsHeader = new TextDisplayBuilder().setContent("## Units");
      const unitsQuestions = new TextDisplayBuilder().setContent(
        "-# What do units do?\n-# What are our companies?\n-# What genre is my company in?\n-# Which company am I best suited for?",
      );

      const ranksHeader = new TextDisplayBuilder().setContent("## Ranks");
      const ranksQuestions = new TextDisplayBuilder().setContent(
        "-# What does my rank do?\n-# How does our rank system work?\n-# What is the difference between some ranks?\n-# Who do I contact in each situation?",
      );

      const uniformsHeader = new TextDisplayBuilder().setContent("## Uniforms");
      const uniformsQuestions = new TextDisplayBuilder().setContent(
        "-# What uniform do I wear?\n-# What do my fellow soldiers wear?\n-# Am I allowed to use a gas mask?",
      );

      const loadoutHeader = new TextDisplayBuilder().setContent("## Guns & Equipment");
      const loadoutQuestions = new TextDisplayBuilder().setContent(
        "-# What guns can I use?\n-# What should my loadout look like during operations?\n-# Is there a difference between squad leaders and riflemen?\n-# Can I use a backpack?",
      );

      const announcementsPrompt = new TextDisplayBuilder().setContent("Choose which announcements you want");

      const heroSection = new SectionBuilder()
        .addTextDisplayComponents(infoTitle)
        .addTextDisplayComponents(infoIntro)
        .setThumbnailAccessory(thumbnail);

      const separator = new SeparatorBuilder().setDivider(true).setSpacing(1);
      const bigSeparator = new SeparatorBuilder().setDivider(true).setSpacing(2);

      const unitsButton = new ButtonBuilder().setCustomId("info_units").setLabel("Units").setStyle(ButtonStyle.Primary);
      const ranksButton = new ButtonBuilder().setCustomId("info_ranks").setLabel("Ranks").setStyle(ButtonStyle.Primary);
      const uniformsButton = new ButtonBuilder().setCustomId("info_uniforms").setLabel("Uniforms").setStyle(ButtonStyle.Primary);
      const equipmentButton = new ButtonBuilder()
        .setCustomId("info_equipment")
        .setLabel("Guns & Equipment")
        .setStyle(ButtonStyle.Primary);

      const announcementOptions = [
        { label: "Minor Announcements", value: "minor", description: "Small updates and reminders." },
        { label: "Server Updates", value: "server", description: "Major game/server news." },
        { label: "Bunker Raids", value: "bunkerRaid", description: "Alerts for bunker raids." },
        { label: "Bunker Helper", value: "bunkerHelper", description: "Alerts for helping with getting a bunker going." },
        { label: "Chef Announcements", value: "chef", description: "Updates related to our chef and food services." },
      ];

      const announcementSelect = new StringSelectMenuBuilder()
        .setCustomId("info_announcements_select")
        .setPlaceholder("Toggle which announcements you receive")
        .setMinValues(0)
        .setMaxValues(announcementOptions.length)
        .addOptions(announcementOptions);
      const announcementRow = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(announcementSelect);
      const BattalionTracker = new ButtonBuilder()
      .setStyle(ButtonStyle.Link)
      .setURL("https://docs.google.com/spreadsheets/d/1cHKnD_4-Rx-ZUd9WC8P7G0KPNUUG83A5p3YjeLMddqs/edit?usp=sharing")
      .setLabel("Battalion Tracker")
      const ORBAT = new ButtonBuilder()
        .setStyle(ButtonStyle.Link)
        .setURL(
          "https://docs.google.com/spreadsheets/d/1cHKnD_4-Rx-ZUd9WC8P7G0KPNUUG83A5p3YjeLMddqs/edit?usp=sharing"
        )
        .setLabel("ORBAT")
        .setDisabled(true);
      const privateServerButton = new ButtonBuilder()
        .setCustomId("info_private_server")
        .setLabel("Private Server")
        .setStyle(ButtonStyle.Secondary);
      const linkBtn = new ActionRowBuilder<ButtonBuilder>()
      .addComponents(BattalionTracker)
      .addComponents(ORBAT)
      .addComponents(privateServerButton)

      const infoContainer = new ContainerBuilder()
        .addMediaGalleryComponents(headerGallery)
        .addSeparatorComponents(bigSeparator)
        .addSectionComponents(heroSection)
        .addSeparatorComponents(separator)
        .addSectionComponents(
          new SectionBuilder().addTextDisplayComponents(unitsHeader).addTextDisplayComponents(unitsQuestions).setButtonAccessory(unitsButton),
        )
        .addSeparatorComponents(separator)
        .addSectionComponents(
          new SectionBuilder().addTextDisplayComponents(ranksHeader).addTextDisplayComponents(ranksQuestions).setButtonAccessory(ranksButton),
        )
        .addSeparatorComponents(separator)
        .addSectionComponents(
          new SectionBuilder().addTextDisplayComponents(uniformsHeader).addTextDisplayComponents(uniformsQuestions).setButtonAccessory(uniformsButton),
        )
        .addSeparatorComponents(separator)
        .addSectionComponents(
          new SectionBuilder()
            .addTextDisplayComponents(loadoutHeader)
            .addTextDisplayComponents(loadoutQuestions)
            .setButtonAccessory(equipmentButton),
        )
        .addSeparatorComponents(separator)
        .addActionRowComponents(linkBtn)
        .addTextDisplayComponents(announcementsPrompt)
        .addActionRowComponents(announcementRow);

      const v2Flag = MessageFlagsBitField.Flags.IsComponentsV2;

      await textChan.send({
        flags: v2Flag,
        components: [infoContainer],
      });

      logger.info("[InformationPoster] Information panel posted to information channel.");
    } catch (err) {
      logger.error("[InformationPoster] Error while attempting to post information panel", err);
    }
  }
}
