/**
 * @file src/events/guild/WelcomeMessage.ts
 * @description Handles the welcome message event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  Events,
  GuildMember,
  MessageFlagsBitField,
  SectionBuilder,
  SeparatorBuilder,
  TextChannel,
  TextDisplayBuilder,
  ThumbnailBuilder,
} from "discord.js";
import logger from "../../utils/logger";

export default class WelcomeMessage extends Event {
    /**
 * @description Initializes WelcomeMessage with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.GuildMemberAdd,
      description: "Sends a welcome message whenever someone joins.",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param member - Input member required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
public async Execute(member: GuildMember) {
    try {
      const client = this.client as CustomClient;
      const unverifiedRoleId = client.config.UnverifiedRoleId;
      if (unverifiedRoleId && !member.roles.cache.has(unverifiedRoleId)) {
        try {
          await member.roles.add(unverifiedRoleId, "Auto-assign unverified role to new member");
        } catch (roleErr) {
          logger.warn("[WelcomeMessage] Failed to add Unverified role", roleErr);
        }
      }
      const channelId = client.config.welcomeChannelId;
      if (!channelId) return;

      const channel = await member.guild.channels.fetch(channelId);
      if (!channel || !channel.isTextBased()) return;

      const textChannel = channel as TextChannel;
      const v2Flag = MessageFlagsBitField.Flags.IsComponentsV2;
      const divider = new SeparatorBuilder().setDivider(true).setSpacing(1);

      const welcomeText = new TextDisplayBuilder().setContent(
        `# Welcome ${member}  
We're glad to have you in TF-A!  
Use the buttons below to explore the server and get familiar with our units, ranks, equipment, and community resources.  
If you need help, support is always one click away.
`
      );
      const thumbnail = new ThumbnailBuilder().setURL(
        "https://cdn.discordapp.com/attachments/1406991367179079683/1439381524414726336/Task-force_Adak.png?ex=691a5001&is=6918fe81&hm=60e686a07302aa20170d3cd9b30380170d7c39dbc87df4c68c2be920c7abe911&",
      );

      const section = new SectionBuilder()
        .addTextDisplayComponents(welcomeText)
        .setThumbnailAccessory(thumbnail);

      const infoButton = new ButtonBuilder()
        .setLabel("Information")
        .setStyle(ButtonStyle.Link)
        .setURL(
          `https://discord.com/channels/${member.guild.id}/${client.config.informationChannelId ?? channelId}`,
        );

      const rulesButton = new ButtonBuilder()
        .setLabel("Rules")
        .setStyle(ButtonStyle.Link)
        .setURL(
          `https://discord.com/channels/${member.guild.id}/${client.config.rulesChannelId}`,
        );

      const ticketButton = new ButtonBuilder()
        .setLabel("Support Tickets")
        .setStyle(ButtonStyle.Link)
        .setURL(
          `https://discord.com/channels/${member.guild.id}/${client.config.supportChannelId ?? channelId}`,
        );

      const buttonRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
        infoButton,
        rulesButton,
        ticketButton,
      );

      const heroImage = new MediaGalleryItemBuilder()
        .setURL(
          "https://media.discordapp.net/attachments/1439951589543776307/1440436664701943890/INFORMATION_3.png?ex=691e26ae&is=691cd52e&hm=f87b9421e21a15d35a6e9f5dfca76468a551c7f17cca132758483ba47dbed924&=&format=webp&quality=lossless&width=1768&height=442",
        )
        .setDescription("TF-A Welcome Briefing");
      const heroDivider = new SeparatorBuilder().setDivider(true).setSpacing(2);

      const container = new ContainerBuilder()
        .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(heroImage))
        .addSeparatorComponents(heroDivider)
        .addSectionComponents(section)
        .addSeparatorComponents(divider)
        .addActionRowComponents(buttonRow);

      await textChannel.send({
        flags: v2Flag,
        components: [container],
      });
    } catch (err) {
      logger.error("[WelcomeMessage] Failed to send welcome message", err);
    }
  }
}
