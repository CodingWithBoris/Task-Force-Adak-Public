/**
 * @file src/interactions/buttons/rgeRequestButtons.ts
 * @description Defines interaction handling for rge request buttons, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import {
  ActionRowBuilder,
  ButtonInteraction,
  ChannelType,
  MessageFlagsBitField,
  StringSelectMenuBuilder,
} from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import RgeRequestModel from "../../base/schemas/RgeRequest";
import {
  buildRgeRequestActionRow,
  buildRgeRequestContainer,
  getRgeDecisionRoleIds,
  getRgeForumChannelId,
  getRgeForumTagIds,
  getRgeMemberRoleIds,
  isRgeDecisionAction,
} from "../../utils/rgeRequests";
import logger from "../../utils/logger";
import { buildMessagePayload } from "../../utils/messages";

/**
 * @description Adds members to thread for interaction handling.
 * @param thread - Input thread required to add new entries.
 * @param memberIds - Input member ids required to add new entries.
 * @param reason - Input reason required to add new entries.
 * @returns Completes after applying side effects for this routine.
 */
async function addMembersToThread(
  thread: any,
  memberIds: string[],
  reason: string,
): Promise<void> {
  for (const id of memberIds) {
    try {
      await thread.members.add(id, reason);
    } catch {
      // ignore add failures
    }
  }
}

/**
 * @description Handles rge request button for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleRgeRequestButton(
  client: CustomClient,
  interaction: ButtonInteraction,
): Promise<void> {
  if (!interaction.inGuild() || !interaction.guild) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Guild Required",
        body: "This action must be used in a server.",
        flags: MessageFlagsBitField.Flags.Ephemeral,
      }),
    });
    return;
  }

  const parts = interaction.customId.split(":");
  if (parts.length < 3) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Invalid Action",
        body: "Invalid request action.",
        flags: MessageFlagsBitField.Flags.Ephemeral,
      }),
    });
    return;
  }

  const action = parts[1];
  const requestId = parts[2];
  if (!isRgeDecisionAction(action)) {
    return;
  }

  const request = await RgeRequestModel.findOne({ requestId }).exec();
  if (!request) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Request Not Found",
        body: "Request not found.",
        flags: MessageFlagsBitField.Flags.Ephemeral,
      }),
    });
    return;
  }

  const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  if (!member) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Role Check Failed",
        body: "Unable to verify your roles.",
        flags: MessageFlagsBitField.Flags.Ephemeral,
      }),
    });
    return;
  }

  const decisionRoleIds = getRgeDecisionRoleIds(client.config);
  if (!decisionRoleIds.length || !member.roles.cache.some((role) => decisionRoleIds.includes(role.id))) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Permission Required",
        body: "You do not have permission to manage RGE requests.",
        flags: MessageFlagsBitField.Flags.Ephemeral,
      }),
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlagsBitField.Flags.Ephemeral });

  if (["completed", "dropped", "denied"].includes(request.status)) {
    await interaction.editReply(
      buildMessagePayload({
        tone: "warning",
        title: "Already Finalized",
        body: "This request is already finalized.",
      }),
    );
    return;
  }

  if (action === "accept") {
    if (request.status === "accepted") {
      await interaction.editReply(
        buildMessagePayload({
          tone: "warning",
          title: "Already Accepted",
          body: "This request has already been accepted.",
        }),
      );
      return;
    }

    request.status = "accepted";
    request.acceptedById = interaction.user.id;
    request.acceptedByTag = interaction.user.tag;

    let rgeThread: any | null = null;
    const requestChannel = await interaction.guild.channels.fetch(request.channelId).catch(() => null);
    if (requestChannel && requestChannel.isTextBased()) {
      try {
        const thread = await (requestChannel as any).threads.create({
          name: `${request.title} (Accepted)`,
          type: ChannelType.PrivateThread,
          invitable: true,
          reason: "RGE request accepted",
        });
        rgeThread = thread;
        request.threadId = thread.id;

        const memberRoleIds = getRgeMemberRoleIds(client.config);
        await interaction.guild.members.fetch();
        const memberIds = new Set<string>();
        for (const guildMember of interaction.guild.members.cache.values()) {
          if (guildMember.user.bot) continue;
          if (memberRoleIds.some((roleId) => guildMember.roles.cache.has(roleId))) {
            memberIds.add(guildMember.id);
          }
        }
        memberIds.add(request.requesterId);
        memberIds.add(interaction.user.id);
        await addMembersToThread(thread, [...memberIds], "RGE request accepted");
      } catch (err) {
        logger.error("[RGE] Failed to create thread", err);
      }
    }

    const forumChannelId = getRgeForumChannelId(client.config);
    if (forumChannelId) {
      const forumChannel = await interaction.guild.channels.fetch(forumChannelId).catch(() => null);
      if (forumChannel && forumChannel.type === ChannelType.GuildForum) {
        try {
          const forumThread = await forumChannel.threads.create({
            name: request.title,
            message: {
              content: [
                `**Request ID:** ${request.requestId}`,
                `**Requester:** <@${request.requesterId}>`,
                "",
                `**Description:** ${request.description}`,
                "",
                `**Needs:** ${request.needs}`,
                "",
                `**Wants:** ${request.wants}`,
              ].join("\n"),
            },
          });
          request.forumThreadId = forumThread.id;
        } catch (err) {
          logger.error("[RGE] Failed to create forum post", err);
        }
      }
    }

    await request.save();

    const container = buildRgeRequestContainer(request, client.config);
    const actionRow = buildRgeRequestActionRow(request.status, request.requestId);
    const components = actionRow ? [container, actionRow] : [container];

    await interaction.message.edit({ components });

    const tagIds = getRgeForumTagIds(client.config);
    const tagOptions = [
      { label: "Completed", value: tagIds.completed },
      { label: "Inconstruction", value: tagIds.inConstruction },
      { label: "Urban", value: tagIds.urban },
      { label: "Rural", value: tagIds.rural },
      { label: "Misc", value: tagIds.misc },
    ].filter((option) => Boolean(option.value));

    if (request.forumThreadId && tagOptions.length) {
      const select = new StringSelectMenuBuilder()
        .setCustomId(`rge_tags:${request.requestId}`)
        .setPlaceholder("Select project tags")
        .setMinValues(1)
        .setMaxValues(tagOptions.length)
        .addOptions(tagOptions);

      const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select);

      if (!rgeThread && request.threadId) {
        rgeThread = await interaction.guild.channels.fetch(request.threadId).catch(() => null);
      }

      if (rgeThread && rgeThread.isThread()) {
        await rgeThread.send({
          content: `<@${interaction.user.id}> Select tags for the forum project.`,
          components: [row],
          allowedMentions: { users: [interaction.user.id] },
        });
        await interaction.editReply(
          buildMessagePayload({
            tone: "success",
            title: "Request Accepted",
            body: "Request accepted. Tag selector posted in the private thread.",
          }),
        );
        return;
      }

      const tagPrompt = buildMessagePayload({
        tone: "info",
        title: "Select Tags",
        body: "Select tags for the forum project.",
      });

      await interaction.editReply({
        ...tagPrompt,
        components: [...tagPrompt.components, row],
      });
      return;
    }

    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Request Accepted",
        body: "Request accepted.",
      }),
    );
    return;
  }

  if (action === "hold") {
    request.status = "hold";
    request.acceptedById = interaction.user.id;
    request.acceptedByTag = interaction.user.tag;
    await request.save();

    const container = buildRgeRequestContainer(request, client.config);
    const actionRow = buildRgeRequestActionRow(request.status, request.requestId);
    const components = actionRow ? [container, actionRow] : [container];
    await interaction.message.edit({ components });
    await interaction.editReply(
      buildMessagePayload({
        tone: "info",
        title: "Request On Hold",
        body: "Request marked as Until Further Notice.",
      }),
    );
    return;
  }

  if (action === "deny") {
    request.status = "denied";
    request.acceptedById = interaction.user.id;
    request.acceptedByTag = interaction.user.tag;
    await request.save();

    const container = buildRgeRequestContainer(request, client.config);
    await interaction.message.edit({ components: [container] });
    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Request Denied",
        body: "Request denied.",
      }),
    );
    return;
  }

  if (action === "complete" || action === "drop") {
    request.status = action === "complete" ? "completed" : "dropped";
    request.acceptedById = interaction.user.id;
    request.acceptedByTag = interaction.user.tag;
    await request.save();

    if (request.threadId) {
      try {
        const thread = await interaction.guild.channels.fetch(request.threadId).catch(() => null);
        if (thread && thread.isThread()) {
          await thread.setArchived(true, "RGE request finalized");
        }
      } catch (err) {
        logger.error("[RGE] Failed to archive thread", err);
      }
    }

    const container = buildRgeRequestContainer(request, client.config);
    await interaction.message.edit({ components: [container] });
    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: action === "complete" ? "Request Completed" : "Request Dropped",
        body: action === "complete" ? "Request marked completed." : "Request dropped.",
      }),
    );
  }
}
