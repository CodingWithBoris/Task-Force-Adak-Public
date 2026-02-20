/**
 * @file src/interactions/modals/ticketCloseReasonModal.ts
 * @description Defines interaction handling for ticket close reason modal, mapping Discord component/modal/select behavior to TF-A business actions.
 */
// src/interactions/modals/ticketCloseReasonModal.ts
import { 
  ModalSubmitInteraction,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  FileBuilder,
  AttachmentBuilder
} from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import TicketModel from "../../base/schemas/Ticket";
import { fetchAllMessages, createTranscriptFile } from "../../utils/ticketUtils";
import fs from "fs";
import path from "path";
import logger from "../../utils/logger";
import { buildMessagePayload } from "../../utils/messages";

/**
 * @description Handles ticket close reason modal for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Resolves when the routine has finished.
 */
export async function handleTicketCloseReasonModal(client: CustomClient, interaction: ModalSubmitInteraction) {
  try {
    // customId: ticket_close_reason_modal_<ticketId>_<closerId>
    const parts = interaction.customId.split("_");
    // Expect parts like ["ticket","close","reason","modal","<ticketId>","<closerId>"]
    if (parts.length < 6) {
      await interaction.reply({
        ...buildMessagePayload({
          tone: "error",
          title: "Invalid Modal",
          body: "Malformed modal ID.",
        }),
        ephemeral: true,
      });
      return;
    }

    const ticketId = parseInt(parts[4], 10);
    const closerId = parts[5];
    if (String(interaction.user.id) !== String(closerId)) {
      await interaction.reply({
        ...buildMessagePayload({
          tone: "error",
          title: "Not For You",
          body: "This modal is not for you.",
        }),
        ephemeral: true,
      });
      return;
    }

    const reason = interaction.fields.getTextInputValue("close_reason");
    await interaction.deferReply({ ephemeral: true });

    const ticket = await TicketModel.findOne({ guildId: interaction.guildId, ticketId });
    if (!ticket) {
      await interaction.editReply(
        buildMessagePayload({
          tone: "error",
          title: "Ticket Not Found",
          body: "Ticket not found in DB.",
        }),
      );
      return;
    }

    // save close reason and mark closed
    ticket.closeReason = reason;
    ticket.status = "closed";
    ticket.closedAt = new Date();
    await ticket.save();

    // get channel (the modal is submitted from the channel)
    const channel = interaction.channel;
    if (!channel) {
      await interaction.editReply(
        buildMessagePayload({
          tone: "error",
          title: "Channel Unavailable",
          body: "Channel not available.",
        }),
      );
      return;
    }

    // fetch all messages and create transcript
    const allMessages = await fetchAllMessages(channel);
    const filepath = await createTranscriptFile(allMessages);

    if (!filepath) {
      logger.error("[TICKET CLOSE REASON] createTranscriptFile returned no path.");
      await interaction.editReply(
        buildMessagePayload({
          tone: "error",
          title: "Transcript Failed",
          body: "Failed to create transcript file.",
        }),
      );
      return;
    }

    // Build display components
    const ticketCloseWithReasonTitle = new TextDisplayBuilder()
      .setContent(`# Ticket ${ticketId} Closed`);
    const ticketCloseWithReasonDescription = new TextDisplayBuilder()
      .setContent(
        `The ticket has been closed with a reason by <@${interaction.user.id}>.\n` +
        `## Ticket Information\n` +
        `• **Type:** ${ticket.type}(#${ticketId})\n` +
        `• **Close Reason:** ${reason}\n` +
        `• **Opened by:** <@${ticket.creatorId}>\n` +
        `• **Opened at:** <t:${Math.floor(ticket.createdAt.getTime() / 1000)}:F>`
      );

    // container for components (we will add a File component as well)
    const ticketCloseWithReasonContainer = new ContainerBuilder()
      .addTextDisplayComponents(ticketCloseWithReasonTitle)
      .addTextDisplayComponents(ticketCloseWithReasonDescription);

    // send transcript + embed to transcription channel if configured
    const tChanId = client.config.transcriptionChannelId;
    if (tChanId) {
      try {
        const tChan = await interaction.guild?.channels.fetch(tChanId);
        if (tChan && tChan.isTextBased()) {
          // ensure the file is read and named correctly
          const filename = path.basename(filepath); // must match attachment://<filename>
          // Create an AttachmentBuilder for the file (using a stream/read)
          const attachment = new AttachmentBuilder(fs.createReadStream(filepath), { name: filename });

          // Add a File component that references the uploaded attachment via attachment://<name>
          const fileComponent = new FileBuilder()
            .setURL(`attachment://${filename}`);

          ticketCloseWithReasonContainer.addFileComponents(fileComponent);

          // Send the message — note: when using Components V2 you must pass the IsComponentsV2 flag
          await (tChan as any).send({
            flags: MessageFlags.IsComponentsV2,
            components: [ticketCloseWithReasonContainer],
            files: [attachment],
          });
        } else {
          logger.warn("[TICKET CLOSE REASON] transcription channel is not text based or not found.");
        }
      } catch (sendErr) {
        logger.error("[TICKET CLOSE REASON] failed to send transcript", sendErr);
      }
    }

    // delete the channel
    try {
      await channel.delete(`Ticket ${ticketId} closed with reason by ${interaction.user.tag}`);
    } catch (delErr) {
      logger.error("[TICKET CLOSE REASON] failed to delete channel", delErr);
    }

    // remove temporary file if it exists
    try {
      if (filepath && fs.existsSync(filepath)) {
        fs.unlinkSync(filepath);
      }
    } catch (unlinkErr) {
      logger.warn("[TICKET CLOSE REASON] Failed to remove transcript file", unlinkErr);
    }

    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: "Ticket Closed",
        body: `Ticket #${ticketId} closed and transcript uploaded.`,
      }),
    );
  } catch (err) {
    logger.error("[TICKET CLOSE REASON] Unexpected error", err);
    try {
      await interaction.reply({
        ...buildMessagePayload({
          tone: "error",
          title: "Ticket Close Failed",
          body: "An unexpected error occurred while closing the ticket.",
        }),
        ephemeral: true,
      });
    } catch {}
  }
}
