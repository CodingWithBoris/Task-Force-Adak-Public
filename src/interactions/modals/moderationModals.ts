/**
 * @file src/interactions/modals/moderationModals.ts
 * @description Defines interaction handling for moderation modals, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import {
  ModalSubmitInteraction,
  EmbedBuilder,
} from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";
import UserModeration from "../../base/schemas/UserModeration";
import { getOrCreateThread, parseDuration, buildProfileEmbed } from "../../utils/moderationUtils"; // ✅ added buildProfileEmbed
import { buildMessagePayload, MessageOptions } from "../../utils/messages";

/**
 * @description Handles respond for interaction handling.
 * @param interaction - Input interaction required to run this routine.
 * @param options - Input options required to run this routine.
 * @param ephemeral - Input ephemeral required to run this routine.
 * @returns Resolves when the routine has finished.
 */
async function safeRespond(
  interaction: ModalSubmitInteraction,
  options: MessageOptions,
  ephemeral = true
) {
  try {
    const payload = buildMessagePayload(options);
    if (interaction.replied) return interaction.followUp({ ...payload, ephemeral });
    if (interaction.deferred) return interaction.editReply(payload);
    return interaction.reply({ ...payload, ephemeral });
  } catch {
    // swallow error
  }
}

/**
 * @description Handles moderation modal for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Resolves when the routine has finished.
 */
export async function handleModerationModal(client: CustomClient, interaction: ModalSubmitInteraction) {
  await interaction.deferReply({ ephemeral: true }).catch(() => {});

  const [_, action, userId] = interaction.customId.split("_");
  let reason: string;
  try {
    reason = interaction.fields.getTextInputValue("reason");
  } catch {
    await safeRespond(interaction, {
      tone: "error",
      title: "Missing Field",
      body: "Required field `reason` missing.",
    });
    return;
  }

  let durationStr: string | undefined;
  try {
    durationStr = interaction.fields.getTextInputValue("duration") || undefined;
  } catch {
    durationStr = undefined;
  }

  let durationMs: number | null | undefined = undefined;
  if (durationStr) {
    durationMs = parseDuration(durationStr);
    if (durationMs === null) {
      await safeRespond(interaction, {
        tone: "error",
        title: "Invalid Duration",
        body: "Invalid duration format.",
      });
      return;
    }
  }

  const guild = interaction.guild!;
  let member;
  try {
    member = await guild.members.fetch(userId);
  } catch {
    member = undefined;
  }
  const user = member?.user || (await client.users.fetch(userId));

  let success = false;
  let errorMsg = "";

  try {
    switch (action) {
      case "mute":
        if (!member || !client.config.muteRoleId)
          throw new Error("Member not found or mute role missing.");
        await member.roles.add(client.config.muteRoleId, reason);
        if (durationMs) {
          setTimeout(async () => {
            try {
              const stillMember = await guild.members.fetch(userId);
              await stillMember.roles.remove(client.config.muteRoleId, "Mute expired");
            } catch {}
          }, durationMs);
        }
        success = true;
        break;

      case "timeout":
        if (!member) throw new Error("Member not found.");
        if (!durationMs) throw new Error("Timeout requires a duration.");
        await member.timeout(durationMs, reason);
        success = true;
        break;

      case "kick":
        if (!member) throw new Error("Member not found.");
        await member.kick(reason);
        success = true;
        break;

      case "ban":
        await guild.bans.create(userId, { reason });
        if (durationMs) {
          setTimeout(async () => {
            try {
              await guild.bans.remove(userId, "Ban expired");
            } catch {}
          }, durationMs);
        }
        success = true;
        break;

      default:
        throw new Error(`Unknown action: ${action}`);
    }
  } catch (err: any) {
    errorMsg = err.message ?? String(err);
  }

  if (!success) {
    await safeRespond(interaction, {
      tone: "error",
      title: "Moderation Failed",
      body: `Failed to apply ${action}: ${errorMsg}`,
    });
    return;
  }

  const now = new Date();

  try {
    const doc = await UserModeration.findOne({ userId, guildId: guild.id });
    if (doc) {
      doc.punishments.push({
        type: action,
        reason,
        duration: durationStr,
        modId: interaction.user.id,
        date: now,
      });
      await doc.save();

      // ✅ Update the moderation profile embed after saving
      try {
        const { profileMessage } = await getOrCreateThread(client, guild.id, userId);
        const updatedEmbed = buildProfileEmbed(user, doc);
        await profileMessage.edit({ embeds: [updatedEmbed] });
      } catch (updateErr) {
        logger.error(`[MOD] Failed to update moderation embed for ${userId}`, updateErr);
      }
    }
  } catch (dbErr) {
    logger.error("[MOD] DB save failed", dbErr);
  }

  // Log moderation action to thread
  const unix = Math.floor(now.getTime() / 1000);
  const { thread } = await getOrCreateThread(client, guild.id, userId);
  const embed = new EmbedBuilder()
    .setColor("Red")
    .setTitle(`${action.toUpperCase()} applied`)
    .setDescription(
      `**Reason:** ${reason}\n**Duration:** ${durationStr || "Permanent"}\n**By:** ${interaction.user.tag}\nAt: <t:${unix}:F> (<t:${unix}:R>)`
    );

  await thread.send({ embeds: [embed] }).catch(() => {});

  await safeRespond(interaction, {
    tone: "success",
    title: "Action Applied",
    body: `${action} applied to ${user.username}.`,
  });

  // Best-effort DM to the user
  try {
    await user.send(
      `You received a **${action.toUpperCase()}** in **${guild.name}** for: ${reason}. Duration: ${durationStr || "Permanent"}`
    );
  } catch {}
}
