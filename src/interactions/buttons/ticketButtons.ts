/**
 * @file src/interactions/buttons/ticketButtons.ts
 * @description Defines interaction handling for ticket buttons, mapping Discord component/modal/select behavior to TF-A business actions.
 */
// src/interactions/buttons/ticketButtons.ts
import {
  ButtonInteraction,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  EmbedBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  FileBuilder,
  AttachmentBuilder,
  MessageFlags,
} from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import TicketModel from "../../base/schemas/Ticket";
import {
  fetchAllMessages,
  createTranscriptFile,
  collectDepartmentRoleIds,
} from "../../utils/ticketUtils";
import fs from "fs";
import path from "path";
import logger from "../../utils/logger";
import { buildMessagePayload } from "../../utils/messages";

/**
 * @description Handles check for interaction handling.
 * @param interaction - Input interaction required to run this routine.
 * @param cfg - Input cfg required to run this routine.
 * @returns True when the check passes; otherwise false.
 */
function staffCheck(interaction: ButtonInteraction, cfg: any): boolean {
  try {
    const deptIds = collectDepartmentRoleIds(cfg);
    if (!interaction.member || !("roles" in (interaction.member as any)))
      return false;
    for (const r of deptIds) {
      if ((interaction.member as any).roles.cache.has(String(r))) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * @description Handles ticket button for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleTicketButton(
  client: CustomClient,
  interaction: ButtonInteraction
): Promise<void> {
  try {
    const id = interaction.customId;
    const cfg = client.config;
    const helperRoleId = cfg.ticketHelpers;
    const member = interaction.member as any;
    const isHelper = helperRoleId ? member?.roles?.cache?.has(helperRoleId) : false;

    // -------------------------
    // CLAIM
    // -------------------------
    if (id.startsWith("ticket_claim_")) {
      if (!staffCheck(interaction, cfg) && !isHelper) {
        await interaction.reply({
          ...buildMessagePayload({
            tone: "error",
            title: "Permission Required",
            body: "You don't have permission to claim this ticket.",
            flags: 64,
          }),
        });
        return;
      }

      const ticketId = parseInt(id.split("_").pop() || "-1", 10);
      const doc = await TicketModel.findOne({
        guildId: interaction.guildId,
        ticketId,
      });
      if (!doc) {
        await interaction.reply({
          ...buildMessagePayload({
            tone: "error",
            title: "Ticket Not Found",
            body: "Ticket not found in DB.",
            flags: 64,
          }),
        });
        return;
      }

      doc.claimedBy = interaction.user.id;
      await doc.save();

      // edit the first bot message embed in the channel to show claimed by
      const msgs = await interaction.channel?.messages.fetch({ limit: 50 });
      const botMsg = msgs?.find(
        (m) => m.author?.id === client.user?.id && m.embeds.length
      );
      if (botMsg) {
        try {
          const newEmbed = EmbedBuilder.from(botMsg.embeds[0]).setFooter({
            text: `Claimed by ${interaction.user.tag}`,
          });
          await botMsg.edit({ embeds: [newEmbed] }).catch(() => {});
        } catch {}
      }

      await interaction.reply({
        ...buildMessagePayload({
          tone: "success",
          title: "Ticket Claimed",
          body: `Ticket #${ticketId} claimed by <@${interaction.user.id}>.`,
          flags: 64,
        }),
      });
      return;
    }

    // -------------------------
    // CLOSE WITH REASON -> show modal
    // customId: ticket_close_reason_<ticketId>
    // -------------------------
    if (id.startsWith("ticket_close_reason_")) {
      if (!isHelper) {
        await interaction.reply({
          ...buildMessagePayload({
            tone: "error",
            title: "Permission Required",
            body: "Only ticket helpers can close with a reason.",
            flags: 64,
          }),
        });
        return;
      }

      const parts = id.split("_");
      const ticketId = parts[3]; // ticket_close_reason_<ticketId>
      const modal = new ModalBuilder()
        .setCustomId(
          `ticket_close_reason_modal_${ticketId}_${interaction.user.id}`
        )
        .setTitle("Close Ticket — Reason");

      const reasonInput = new TextInputBuilder()
        .setCustomId("close_reason")
        .setLabel("Reason for closing this ticket")
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true);

      modal.addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(reasonInput)
      );
      await interaction.showModal(modal);
      return;
    }

    // -------------------------
    // CLOSE -> ask ephemeral confirm (Yes -> transcript, No -> just close)
    // customId: ticket_close_<ticketId>
    // -------------------------
    if (id.startsWith("ticket_close_")) {
      const parts = id.split("_");
      const ticketIdNum = parseInt(parts.pop() || "-1", 10);
      const doc = await TicketModel.findOne({
        guildId: interaction.guildId,
        ticketId: ticketIdNum,
      });
      if (!doc) {
        await interaction.reply({
          ...buildMessagePayload({
            tone: "error",
            title: "Ticket Not Found",
            body: "Ticket not found in DB.",
            flags: 64,
          }),
        });
        return;
      }

      const isCreator = doc.creatorId === interaction.user.id;
      if (!isCreator && !isHelper) {
        await interaction.reply({
          ...buildMessagePayload({
            tone: "error",
            title: "Permission Required",
            body: "You don't have permission to close this ticket.",
            flags: 64,
          }),
        });
        return;
      }

      const ticketId = parts[2] ?? parts[3] ?? String(ticketIdNum);
      const yes = new ButtonBuilder()
        .setCustomId(
          `ticket_confirm_close_yes_${ticketId}_${interaction.user.id}`
        )
        .setLabel("Yes - Transcript")
        .setStyle(ButtonStyle.Primary);
      const no = new ButtonBuilder()
        .setCustomId(
          `ticket_confirm_close_no_${ticketId}_${interaction.user.id}`
        )
        .setLabel("No - Just Close")
        .setStyle(ButtonStyle.Secondary);
      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(yes, no);

      const prompt = buildMessagePayload({
        tone: "info",
        title: "Close Ticket",
        body: "Do you want a transcript of this ticket?",
        flags: 64,
      });

      await interaction.reply({
        ...prompt,
        components: [...prompt.components, row],
      });
      return;
    }

    // -------------------------
    // CONFIRM CLOSE (yes/no)
    // customId: ticket_confirm_close_yes_<ticketId>_<closerId>
    // or      ticket_confirm_close_no_<ticketId>_<closerId>
    // -------------------------
    if (
      id.startsWith("ticket_confirm_close_yes_") ||
      id.startsWith("ticket_confirm_close_no_")
    ) {
      const parts = id.split("_");
      // Expect: ["ticket","confirm","close","yes","<ticketId>","<closerId>"]
      if (parts.length < 6) {
        await interaction.reply({
          ...buildMessagePayload({
            tone: "error",
            title: "Invalid Confirmation",
            body: "Malformed confirmation ID.",
            flags: 64,
          }),
        });
        return;
      }

      const mode = parts[3]; // "yes" or "no"
      const ticketId = parseInt(parts[4], 10);
      const closerId = parts[5];
      if (String(interaction.user.id) !== String(closerId)) {
        await interaction.reply({
          ...buildMessagePayload({
            tone: "error",
            title: "Not For You",
            body: "This confirmation is not for you.",
            flags: 64,
          }),
        });
        return;
      }

      // Defer ephemeral reply
      await interaction.deferReply({ flags: 64 });

      const ticket = await TicketModel.findOne({
        guildId: interaction.guildId,
        ticketId,
      });
      if (!ticket) {
        await interaction.editReply(
          buildMessagePayload({
            tone: "error",
            title: "Ticket Not Found",
            body: "Ticket record not found.",
          }),
        );
        return;
      }

      const channel = interaction.channel;
      if (!channel) {
        await interaction.editReply(
          buildMessagePayload({
            tone: "error",
            title: "Channel Not Found",
            body: "Channel not found.",
          }),
        );
        return;
      }

      const wantTranscript = mode === "yes";
      let filepath: string | null = null;

      try {
        if (wantTranscript) {
          const allMessages = await fetchAllMessages(channel);
          filepath = await createTranscriptFile(allMessages);
        }

        // send as Components V2 TextDisplay + optional file component
        const transcriptionChannelId = client.config.transcriptionChannelId;
        if (transcriptionChannelId) {
          try {
            const tChan = await interaction.guild?.channels.fetch(
              transcriptionChannelId
            );
            if (tChan && tChan.isTextBased()) {
              // Title display
              const titleDisplay = new TextDisplayBuilder().setContent(
                `# Ticket ${ticketId} closed`
              );

              // closedAt timestamp - use ticket.closedAt if available, else now
              const closedAtTs = ticket.closedAt
                ? Math.floor(ticket.closedAt.getTime() / 1000)
                : Math.floor(Date.now() / 1000);

              // Body display (markdown-like)
              let body =
                `**Ticket:** ${ticket.type} (#${ticketId})\n` +
                `**Opened by:** <@${ticket.creatorId}>\n` +
                `**Closed by:** <@${interaction.user.id}>\n` +
                `\n` +
                `**Closed at:** <t:${closedAtTs}:F>\n`;

              if (ticket.closeReason) {
                body += `\n**Close Reason:**\n${ticket.closeReason}\n`;
              }

              const bodyDisplay = new TextDisplayBuilder().setContent(body);

              // Container for the TextDisplays (and file component if present)
              const container = new ContainerBuilder()
                .addTextDisplayComponents(titleDisplay)
                .addTextDisplayComponents(bodyDisplay);

              if (filepath) {
                const filename = path.basename(filepath);
                const attachment = new AttachmentBuilder(
                  fs.createReadStream(filepath),
                  { name: filename }
                );

                const fileComponent = new FileBuilder().setURL(
                  `attachment://${filename}`
                );

                container.addFileComponents(fileComponent);

                await (tChan as any).send({
                  components: [container],
                  files: [attachment],
                  flags: MessageFlags.IsComponentsV2,
                });
              } else {
                // No transcript requested — still send V2 components (no files)
                await (tChan as any).send({
                  components: [container],
                  flags: MessageFlags.IsComponentsV2,
                });
              }
            }
          } catch (e) {
            logger.error("[TICKET CLOSE] error sending transcript", e);
          }
        }

        // mark closed
        ticket.status = "closed";
        ticket.closedAt = new Date();
        await ticket.save();

        // delete channel
        try {
          await channel.delete(
            `Ticket ${ticketId} closed by ${interaction.user.tag}`
          );
        } catch (e) {
          logger.error("[TICKET CLOSE] failed to delete channel", e);
        }

        // cleanup file
        try {
          if (filepath && fs.existsSync(filepath)) fs.unlinkSync(filepath);
        } catch {}

        await interaction.editReply(
          buildMessagePayload({
            tone: "success",
            title: "Ticket Closed",
            body: `Ticket #${ticketId} closed.`,
          }),
        );
        return;
      } catch (err) {
        logger.error("[TICKET CLOSE] Unexpected error", err);
        try {
          if (filepath && fs.existsSync(filepath)) fs.unlinkSync(filepath);
        } catch {}
        await interaction.editReply(
          buildMessagePayload({
            tone: "error",
            title: "Ticket Close Failed",
            body: "An error occurred while closing the ticket.",
          }),
        );
        return;
      }
    }

    // -------------------------
    // unknown button
    // -------------------------
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Unknown Action",
        body: "Unknown ticket action.",
        flags: 64,
      }),
    });
    return;
  } catch (err) {
    logger.error("[TICKET BUTTON] Uncaught error", err);
    try {
      await interaction.reply({
        ...buildMessagePayload({
          tone: "error",
          title: "Unexpected Error",
          body: "An unexpected error occurred handling the button.",
          flags: 64,
        }),
      });
    } catch {}
    return;
  }
}
