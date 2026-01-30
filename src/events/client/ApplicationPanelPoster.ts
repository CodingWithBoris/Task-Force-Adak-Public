import Event from "../../base/classes/Event";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  Events,
  MessageFlagsBitField,
  TextChannel,
} from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import { APPLICATION_BUTTON_IDS } from "../../interactions/modals/application";
import logger from "../../utils/logger";

export default class ApplicationPanelPoster extends Event {
  constructor(client: CustomClient) {
    super(client, {
      name: Events.ClientReady,
      description: "Posts the enlistment application call-to-action with the modal trigger button.",
      once: true,
    });
  }

  public async Execute() {
    const cfg = (this.client as CustomClient).config;
    const channelId = cfg.applicationChannelId;
    if (!channelId) {
      logger.warn("[ApplicationPanelPoster] applicationChannelId not configured - skipping.");
      return;
    }

    const guild = await this.client.guilds.fetch(cfg.guildId).catch(() => null);
    if (!guild) {
      logger.warn("[ApplicationPanelPoster] Could not fetch guild - skipping panel post.");
      return;
    }

    const chan = await guild.channels.fetch(channelId);
    if (!chan || !chan.isTextBased()) {
      logger.warn("[ApplicationPanelPoster] Application channel missing or not text.");
      return;
    }

    const textChannel = chan as TextChannel;
    const existing = await textChannel.messages.fetch({ limit: 25 }).catch(() => null);
    const alreadyPosted =
      existing?.some(
        (msg) =>
          msg.author?.id === this.client.user?.id &&
          msg.embeds.some((embed) => embed.title === "Enlistment Applications"),
      ) ?? false;

    if (alreadyPosted) {
      return;
    }

    const embed = new EmbedBuilder()
      .setTitle("Enlistment Applications")
      .setDescription(
        "Ready to join Task Force Adak? Click the button below to submit your enlistment details. " +
          "Make sure your Bloxlink data is up-to-date so we can verify your Roblox identity.",
      )
      .setColor("#5865F2");

    const buttons = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(APPLICATION_BUTTON_IDS.enlist)
        .setLabel("Apply to TF-A")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(APPLICATION_BUTTON_IDS.allied)
        .setLabel("Allied / Affiliate")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(APPLICATION_BUTTON_IDS.guest)
        .setLabel("Guest Access")
        .setStyle(ButtonStyle.Secondary),
    );

    await textChannel.send({
      embeds: [embed],
      components: [buttons],
      flags: MessageFlagsBitField.Flags.SuppressNotifications,
    });
  }
}
