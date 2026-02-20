/**
 * @file src/base/services/CaseService.ts
 * @description Provides the case service service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import {
  ForumChannel,
  ThreadAutoArchiveDuration,
  ChannelType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Guild,
} from "discord.js";
import CaseRecord, { IInfraction } from "../schemas/CaseRecord";
import CustomClient from "../classes/CustomClient";
import logger from "../../utils/logger";

export default class CaseService {
    /**
   * @description Handles infraction for service orchestration.
   * @param client - Input client required to run this routine.
   * @param payload - Input payload required to run this routine.
   * @returns Completes after applying side effects for this routine.
   */
  public static async recordInfraction(
    client: CustomClient,
    payload: {
      guild: Guild;
      targetId: string;
      executorId: string;
      rule: string;
      note?: string;
    }
  ): Promise<void> {
    const { guild, targetId, executorId, rule, note } = payload;
    logger.info("[CaseService] recordInfraction called", payload);

    const executor = await guild.members.fetch(executorId);
    const targetUser = await client.users.fetch(targetId);

    // Build infraction
    const infraction: IInfraction = {
      rule,
      count: 0,
      description: note,
      timestamp: new Date(),
    };

    // Fetch or create record
    let record = await CaseRecord.findOne({ userId: targetId });
    const isNew = !record || !record.recordChannelId;
    if (!record) {
      record = new CaseRecord({
        userId: targetId,
        recordChannelId: "",
        infractions: [],
      });
    }

    // Update infractions array
    const existing = record.infractions.find((i) => i.rule === rule);
    if (existing) {
      existing.count = (existing.count ?? 0) + 1;
      existing.timestamp = new Date();
      if (note) existing.description = note;
    } else {
      record.infractions.push({ ...infraction, count: 1 });
    }

    // Save the record only once
    await record.save();

    // Build parent embed
        /**
 * @description Builds parent embed for service orchestration.
 * @returns Returns the computed result for this routine.
 */
const buildParentEmbed = () => {
      const e = new EmbedBuilder()
        .setTitle(`Case for ${targetUser.tag} (${targetId})`)
        .setDescription(
          `**Display Name:** ${guild.members.cache.get(targetId)?.displayName}`
        )
        .setFooter({ text: `Case ID: ${record!._id}` })
        .setTimestamp(record!.createdAt);

      record!.infractions.forEach((i) =>
        e.addFields({ name: `${i.count} Count(s)`, value: i.rule, inline: false })
      );
      return e;
    };

    // Buttons
    const actionRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`case_ban_${targetId}`)
        .setLabel("Ban")
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(`case_softban_${targetId}`)
        .setLabel("Softban")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`case_kick_${targetId}`)
        .setLabel("Kick")
        .setStyle(ButtonStyle.Primary)
    );

    // Fetch the forum channel
    const raw = await guild.channels.fetch(
      client.config.Moderation.Channels.internalCase
    );
    if (!raw || raw.type !== ChannelType.GuildForum) {
      throw new Error("internalCase is not a ForumChannel");
    }
    const forum = raw as ForumChannel;

    // Build the infraction embed once
    const infractionEmbed = new EmbedBuilder()
      .setDescription(`🔔 **Rule:** ${rule}\n**By:** ${executor.user.tag}`)
      .setTimestamp();

    // Create thread if new
    if (isNew) {
      logger.info("[CaseService] creating new thread in", forum.id);
      const thread = await forum.threads.create({
        name: `${targetUser.tag} — ${targetId}`,
        autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
        reason: `New case for ${targetUser.tag}`,
        message: { embeds: [buildParentEmbed()], components: [actionRow] },
      });
      record.recordChannelId = thread.id;
      await record.save(); // Save the thread ID

      // Send the first infraction into the new thread
      await thread.send({ embeds: [infractionEmbed] });
      return; // Ensure no further execution after creating a new thread
    }

    // Else: update existing thread
    logger.info(
      "[CaseService] fetching existing thread",
      record.recordChannelId
    );
    const fetched = await guild.channels.fetch(record.recordChannelId);
    if (!fetched || !fetched.isThread()) {
      logger.warn("[CaseService] invalid thread ID – clearing and retrying");
      record.recordChannelId = "";
      await record.save();

      // Handle the invalid thread case without recursion
      logger.info(
        "[CaseService] Creating a new thread due to invalid thread ID."
      );
      const thread = await forum.threads.create({
        name: `${targetUser.tag} — ${targetId}`,
        autoArchiveDuration: ThreadAutoArchiveDuration.OneWeek,
        reason: `New case for ${targetUser.tag}`,
        message: { embeds: [buildParentEmbed()], components: [actionRow] },
      });
      record.recordChannelId = thread.id;
      await record.save();

      // Update the parent embed
      const starter = await thread.fetchStarterMessage();
      if (starter) {
        await starter.edit({ embeds: [buildParentEmbed()] });
      } else {
        logger.warn(
          "[CaseService] Starter message is null, unable to update embed."
        );
      }

      // Send the infraction into the recreated thread
      await thread.send({ embeds: [infractionEmbed] });
      return; // Ensure no further execution after handling invalid thread
    }

    const thread = fetched;

    // Post infraction and update parent embed
    await thread.send({ embeds: [infractionEmbed] });

    // Update parent embed
    const starter = await thread.fetchStarterMessage();
    if (starter) {
      await starter.edit({ embeds: [buildParentEmbed()] });
    } else {
      logger.warn(
        "[CaseService] Starter message is null, unable to update embed."
      );
    }
  }
}
