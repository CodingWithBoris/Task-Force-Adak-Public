/**
 * @file src/commands/utilities/qouta.ts
 * @description Implements the qouta command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import {
  ApplicationCommandOptionType,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  ContainerBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
} from "discord.js";
import Command from "../../base/classes/Command";
import CustomClient from "../../base/classes/CustomClient";
import Category from "../../base/enums/Category";
import EventQuotaModel from "../../base/schemas/EventQuota";
import logger from "../../utils/logger";
import { sendModLog } from "../../utils/modLog";

type MessageRef = { messageId: string; channelId?: string };

const MESSAGE_LINK_REGEX =
  /https?:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/channels\/(\d+)\/(\d+)\/(\d+)/i;

const ROLE_CHOICES = [
  { name: "Host", value: "host" },
  { name: "Co-host", value: "cohost" },
];

/**
 * @description Parses message reference for command processing.
 * @param input - Input input required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
function parseMessageReference(input: string): MessageRef | null {
  const trimmed = input.trim().replace(/^<|>$/g, "");
  const match = trimmed.match(MESSAGE_LINK_REGEX);
  if (match) {
    const [, , channelId, messageId] = match;
    return { channelId, messageId };
  }

  if (/^\d{17,20}$/.test(trimmed)) {
    return { messageId: trimmed };
  }

  return null;
}

/**
 * @description Fetches message by id for command processing.
 * @param interaction - Input interaction required to fetch required data.
 * @param channelId - Input channel id required to fetch required data.
 * @param messageId - Input message id required to fetch required data.
 * @returns Resolves when the routine has finished.
 */
async function fetchMessageById(
  interaction: ChatInputCommandInteraction,
  channelId: string,
  messageId: string
) {
  const channel = await interaction.guild?.channels.fetch(channelId);
  if (!channel || !channel.isTextBased()) return null;
  try {
    return await channel.messages.fetch(messageId);
  } catch {
    return null;
  }
}

export default class QoutaCommand extends Command {
    /**
 * @description Initializes QoutaCommand with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: "qouta",
      description: "Record your event host/co-host quota for a log message",
      category: Category.Utilities,
      default_member_permissions: PermissionFlagsBits.ManageRoles,
      dm_permission: false,
      cooldown: 5,
      options: [
        {
          name: "role",
          description: "Which role you had for the event",
          type: ApplicationCommandOptionType.String,
          required: true,
          choices: ROLE_CHOICES,
        },
        {
          name: "message",
          description: "Message ID or message link from event logs",
          type: ApplicationCommandOptionType.String,
          required: true,
        },
      ],
    });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Resolves when the routine has finished.
 */
public async Execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild) {
      return interaction.reply({
        content: "This command can only be used in a server.",
        ephemeral: true,
      });
    }

    await interaction.deferReply({ ephemeral: true });

    const client = this.client as CustomClient;
    const role = interaction.options.getString("role", true);
    const messageInput = interaction.options.getString("message", true);
    const reference = parseMessageReference(messageInput);

    if (!reference) {
      return interaction.editReply({
        content: "Please provide a valid message ID or message link.",
      });
    }

    const logChannelIds = client.config.logChannelIds ?? [];
    if (!logChannelIds.length) {
      return interaction.editReply({
        content: "Log channels are not configured. Update config.logChannelIds first.",
      });
    }

    let logMessage = null;
    if (reference.channelId) {
      if (!logChannelIds.includes(reference.channelId)) {
        return interaction.editReply({
          content: "That message link is not from a configured log channel.",
        });
      }
      logMessage = await fetchMessageById(interaction, reference.channelId, reference.messageId);
    } else {
      for (const channelId of logChannelIds) {
        logMessage = await fetchMessageById(interaction, channelId, reference.messageId);
        if (logMessage) break;
      }
    }

    if (!logMessage) {
      return interaction.editReply({
        content: "I couldn't find that message in the log channels.",
      });
    }

    const now = new Date();
    try {
      const existing = await EventQuotaModel.findOne({ messageId: logMessage.id }).exec();
      if (!existing) {
        const payload: Record<string, unknown> = {
          guildId: logMessage.guildId,
          channelId: logMessage.channelId,
          messageId: logMessage.id,
          eventTimestamp: logMessage.createdAt,
        };

        if (role === "host") {
          payload.hostUserId = interaction.user.id;
          payload.hostClaimedAt = now;
        } else {
          payload.coHostUserId = interaction.user.id;
          payload.coHostClaimedAt = now;
        }

        await EventQuotaModel.create(payload);
      } else if (role === "host") {
        if (existing.hostUserId) {
          if (existing.hostUserId === interaction.user.id) {
            return interaction.editReply({
              content: "You've already claimed host for this event.",
            });
          }
          return interaction.editReply({
            content: `Host is already claimed for this event by <@${existing.hostUserId}>.`,
          });
        }
        if (existing.coHostUserId === interaction.user.id) {
          return interaction.editReply({
            content: "You're already listed as co-host for this event.",
          });
        }
        existing.hostUserId = interaction.user.id;
        existing.hostClaimedAt = now;
        await existing.save();
      } else {
        if (existing.coHostUserId) {
          if (existing.coHostUserId === interaction.user.id) {
            return interaction.editReply({
              content: "You've already claimed co-host for this event.",
            });
          }
          return interaction.editReply({
            content: `Co-host is already claimed for this event by <@${existing.coHostUserId}>.`,
          });
        }
        if (existing.hostUserId === interaction.user.id) {
          return interaction.editReply({
            content: "You're already listed as host for this event.",
          });
        }
        existing.coHostUserId = interaction.user.id;
        existing.coHostClaimedAt = now;
        await existing.save();
      }
    } catch (err) {
      logger.error("[qouta] Failed to record quota entry", err);
      return interaction.editReply({
        content: "Something went wrong while recording your quota entry.",
      });
    }

    await interaction.editReply({
      content: `Logged ${role === "host" ? "host" : "co-host"} for ${logMessage.url}.`,
    });

    const logLabel = role === "host" ? "Host" : "Co-host";
    const logHeader = new TextDisplayBuilder().setContent("# New Qouta Logged");
    const logDetails = new TextDisplayBuilder().setContent(
      [
        `User: <@${interaction.user.id}>`,
        `Role: ${logLabel}`,
        `Log: ${logMessage.url}`,
      ].join("\n")
    );
    const logDivider = new SeparatorBuilder().setDivider(true).setSpacing(1);
    const logContainer = new ContainerBuilder()
      .addTextDisplayComponents(logHeader)
      .addSeparatorComponents(logDivider)
      .addTextDisplayComponents(logDetails);
    await sendModLog(client, "qoutaLog", { components: [logContainer] });
  }
}
