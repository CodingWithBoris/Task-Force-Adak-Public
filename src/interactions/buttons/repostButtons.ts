/**
 * @file src/interactions/buttons/repostButtons.ts
 * @description Defines interaction handling for repost buttons, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { ButtonInteraction } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import { scheduleRepost, setNextPost } from "../../utils/repostManager";
import RepostJobModel from "../../base/schemas/RepostJob";
import logger from "../../utils/logger";

/**
 * @description Handles repost button for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleRepostButton(
  client: CustomClient,
  interaction: ButtonInteraction
): Promise<void> {
  const jobId = interaction.customId;
  const job = await RepostJobModel.findOne({ jobId });
  if (!job) {
    await interaction.reply({
      content: "This button is no longer active.",
      ephemeral: true,
    });
    return;
  }

  try {
    await interaction.message.delete();
  } catch (err) {
    logger.warn(`[Repost] Failed to delete message for job ${jobId}`, err);
  }

  const next = await setNextPost(jobId);
  await scheduleRepost(client, jobId);

  await interaction.reply({
    content: `Acknowledged. Repost scheduled for <t:${Math.floor(next.getTime() / 1000)}:F> (<t:${Math.floor(next.getTime() / 1000)}:R>).`,
    ephemeral: true,
  });
}
