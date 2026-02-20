/**
 * @file src/interactions/selects/infoAnnouncementsSelect.ts
 * @description Defines interaction handling for info announcements select, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { StringSelectMenuInteraction, GuildMember } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";
import { buildMessagePayload } from "../../utils/messages";

const OPTION_CONFIG_KEYS: Record<
  string,
  keyof NonNullable<CustomClient["config"]["announcementRoles"]>
> = {
  minor: "minor",
  server: "server",
  bunkerRaid: "bunkerRaid",
  bunkerHelper: "bunkerHelper",
  chef: "chef",
};

/**
 * @description Resolves member for interaction handling.
 * @param interaction - Input interaction required to resolve runtime values.
 * @returns Resolves when the routine has finished.
 */
function resolveMember(interaction: StringSelectMenuInteraction): Promise<GuildMember> {
  if (interaction.member && "roles" in interaction.member) {
    return Promise.resolve(interaction.member as GuildMember);
  }

  return interaction.guild!.members.fetch(interaction.user.id);
}

/**
 * @description Ensures role for interaction handling.
 * @param member - Input member required to enforce required conditions.
 * @param roleId - Input role id required to enforce required conditions.
 * @param shouldHave - Input should have required to enforce required conditions.
 * @returns Resolves when the routine has finished.
 */
async function ensureRole(member: GuildMember, roleId: string, shouldHave: boolean) {
  if (shouldHave) {
    if (!member.roles.cache.has(roleId)) {
      await member.roles.add(roleId, "Announcement opt-in");
    }
  } else if (member.roles.cache.has(roleId)) {
    await member.roles.remove(roleId, "Announcement opt-out");
  }
}

/**
 * @description Handles info announcements select for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleInfoAnnouncementsSelect(
  client: CustomClient,
  interaction: StringSelectMenuInteraction,
): Promise<void> {
  const configRoles = client.config.announcementRoles;
  if (!configRoles) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Configuration Missing",
        body: "Announcement roles are not configured.",
      }),
      ephemeral: true,
    });
    return;
  }

  const guild = interaction.guild;
  if (!guild) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Guild Required",
        body: "This interaction can only be used inside a guild.",
      }),
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const member = await resolveMember(interaction);
    const selected = new Set(interaction.values);

    for (const [value, key] of Object.entries(OPTION_CONFIG_KEYS)) {
      const roleId = configRoles[key];
      if (!roleId) continue;
      await ensureRole(member, roleId, selected.has(value));
    }

    if (configRoles.misc) {
      await ensureRole(member, configRoles.misc, selected.size > 0);
    }

    const message =
      selected.size > 0
        ? "Announcement preferences updated. You'll receive the selected notifications."
        : "All announcement notifications disabled.";
    await interaction.editReply(
      buildMessagePayload({
        tone: "success",
        title: selected.size > 0 ? "Preferences Updated" : "Preferences Cleared",
        body: message,
      }),
    );
  } catch (err) {
    logger.error("[InfoAnnouncementsSelect] Failed to update roles", err);
    await interaction.editReply(
      buildMessagePayload({
        tone: "error",
        title: "Update Failed",
        body: "Failed to update your roles. Please try again later.",
      }),
    );
  }
}
