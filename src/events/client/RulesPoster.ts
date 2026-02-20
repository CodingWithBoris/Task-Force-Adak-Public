/**
 * @file src/events/client/RulesPoster.ts
 * @description Handles the rules poster event pipeline for client-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
// src/events/client/RulesPoster.ts
import Event from "../../base/classes/Event";
import { Events, ActionRowBuilder, StringSelectMenuBuilder, TextChannel, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MessageFlagsBitField, MediaGalleryBuilder, MediaGalleryItemBuilder, SectionBuilder, ThumbnailBuilder } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";

export default class RulesPoster extends Event {
    /**
 * @description Initializes RulesPoster with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.ClientReady,
      description: "Posts the concise 18+ server rules to the configured rules channel.",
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

      const rulesChannelId = cfg.rulesChannelId;
      if (!rulesChannelId) {
        logger.warn("[RulesPoster] rulesChannelId not set in config — skipping rules post.");
        return;
      }

      const guild = await client.guilds.fetch(cfg.guildId).catch(() => null);
      if (!guild) {
        logger.warn("[RulesPoster] Could not fetch guild — skipping rules post.");
        return;
      }

      const chan = await guild.channels.fetch(rulesChannelId);
      if (!chan) {
        logger.warn(`[RulesPoster] Rules channel ${rulesChannelId} not found — skipping rules post.`);
        return;
      }

      if (!chan.isTextBased()) {
        logger.warn(`[RulesPoster] Rules channel ${rulesChannelId} is not a text channel — skipping rules post.`);
        return;
      }

      const textChan = chan as TextChannel;

      // Avoid reposting if a rules container is already present
        // Only post if the channel is empty
        const lastMsg = await textChan.messages.fetch({ limit: 1 }).catch(() => null);
        if (lastMsg && lastMsg.size > 0) {
            logger.info("[RulesPoster] Channel not empty — skipping rules post.");
            return;
        }


        // Build text displays (concise rules)
      const title = new TextDisplayBuilder().setContent("# Server Rules");

const rulesText1 = new TextDisplayBuilder().setContent(
  `• **Age & Safety**: Roblox is for all ages. Keep interactions age-appropriate. Do NOT share personal info (address, phone number, school, etc.).`
);

const rulesText2 = new TextDisplayBuilder().setContent(
  `• **Respect**: Be respectful. Harassment, hate speech, bullying, doxxing, stalking, or targeted abuse are strictly prohibited. Keep chats friendly and safe for everyone.`
);

const rulesText3 = new TextDisplayBuilder().setContent(
  `• **Illegal Activity**: No discussion or promotion of illegal activity. This includes exploiting, hacking, account stealing, or using/creating malicious software.`
);

const rulesText4 = new TextDisplayBuilder().setContent(
  `• **Safety & NSFW**: Absolutely **no NSFW or sexual content** of any kind. This includes jokes, images, roleplay, or discussions. Roblox and Discord both prohibit sexual content involving minors — zero tolerance.`
);

const rulesText5 = new TextDisplayBuilder().setContent(
  `• **Roblox & Discord Compliance**: Follow Roblox and Discord Terms of Service. No bypassed audio, inappropriate avatars/clothing, or exploiting. Content violating platform rules will be removed.`
);

const rulesText6 = new TextDisplayBuilder().setContent(
  `• **Spam & Ads**: No spam, mass-pinging, chain messages, or unsolicited advertising. Keep conversations in the appropriate channels.
  \n• **English Only**: For moderation reasons we only speak English within this faction.\n• **Don't miss use  AI**: The AI costs us money to run, so please don't misuse it or spam it with unnecessary questions. Use it responsibly.`,
);

const rulesText7 = new TextDisplayBuilder().setContent(
  `• **Moderation**: Moderators may warn, mute, kick, or ban users who violate rules. If you believe a decision was unfair, you may appeal by contacting heading to the [Support Tickers](https://discord.com/channels/1439320665680253041/1439380037253075075).`
);

const rulesFooter = new TextDisplayBuilder().setContent(
  `-# By staying in this server, you agree to follow Roblox’s and Discord’s community guidelines and all listed rules.`
);


      // Relevant policy links (displayed at end)
const linksText = new TextDisplayBuilder().setContent(
  `Relevant policy & guidance:
-# • Discord Community Guidelines: https://discord.com/guidelines
-# • Discord Safety Center: https://discord.com/safety
-# • Discord Age-Restricted Content Rules: https://support.discord.com/hc/en-us/articles/115000084051-Age-Restricted-Channels-and-Content
-# • Roblox Community Standards: https://en.help.roblox.com/hc/en-us/articles/203313410-Roblox-Community-Standards
-# • Roblox Terms of Use: https://en.help.roblox.com/hc/en-us/articles/115004647846-Roblox-Terms-of-Use`
);


      // Optional header image (replace URL if desired)
      const headerImageItem = new MediaGalleryItemBuilder()
        .setURL(
          "https://cdn.discordapp.com/attachments/1406991367179079683/1439383746498531408/INFORMATION_1.png?ex=691a5213&is=69190093&hm=dfe232580fff6b4606d7475ce76c1fe20071ea9a253ea9fa353d1137a006688d&"
        )
        .setDescription("Rules");

      const headerGallery = new MediaGalleryBuilder().addItems(headerImageItem);

      const thumbnail = new ThumbnailBuilder().setURL(
        "https://cdn.discordapp.com/attachments/1406991367179079683/1439381524414726336/Task-force_Adak.png?ex=691a5001&is=6918fe81&hm=60e686a07302aa20170d3cd9b30380170d7c39dbc87df4c68c2be920c7abe911&"
      );

      const rulestop = new SectionBuilder()
        .addTextDisplayComponents(title)
        .addTextDisplayComponents(rulesText1)
        .addTextDisplayComponents(rulesText2)
        .setThumbnailAccessory(thumbnail);

      const separator = new SeparatorBuilder().setDivider(true).setSpacing(1);
      const bigSeparator = new SeparatorBuilder().setDivider(true).setSpacing(2);

      const v2Flag = MessageFlagsBitField.Flags.IsComponentsV2;

      // NOTE: we give the top-level component a customId so we can detect duplicates above
      const rulesContainer = new ContainerBuilder()
        .addMediaGalleryComponents(headerGallery)
        .addSeparatorComponents(bigSeparator)
        .addSectionComponents(rulestop)
        .addTextDisplayComponents(rulesText3)
        .addTextDisplayComponents(rulesText4)
        .addTextDisplayComponents(rulesText5)
        .addTextDisplayComponents(rulesText6)
        .addTextDisplayComponents(rulesText7)
        .addTextDisplayComponents(rulesFooter)
        .addSeparatorComponents(separator)
        .addTextDisplayComponents(linksText);

      await textChan.send({
        flags: v2Flag,
        components: [rulesContainer],
      });

      logger.info("[RulesPoster] Rules panel posted to rules channel.");
    } catch (err) {
      logger.error("[RulesPoster] Error while attempting to post rules panel", err);
    }
  }
}
