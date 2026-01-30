import { StringSelectMenuInteraction, GuildMember } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";
import { buildFeedbackPayload } from "../../utils/feedback";

const OPTION_CONFIG_KEYS: Record<
  string,
  keyof NonNullable<CustomClient["config"]["announcementRoles"]>
> = {
  minor: "minor",
  server: "server",
  bunkerRaid: "bunkerRaid",
  bunkerHelper: "bunkerHelper",
};

function resolveMember(interaction: StringSelectMenuInteraction): Promise<GuildMember> {
  if (interaction.member && "roles" in interaction.member) {
    return Promise.resolve(interaction.member as GuildMember);
  }

  return interaction.guild!.members.fetch(interaction.user.id);
}

async function ensureRole(member: GuildMember, roleId: string, shouldHave: boolean) {
  if (shouldHave) {
    if (!member.roles.cache.has(roleId)) {
      await member.roles.add(roleId, "Announcement opt-in");
    }
  } else if (member.roles.cache.has(roleId)) {
    await member.roles.remove(roleId, "Announcement opt-out");
  }
}

export async function handleInfoAnnouncementsSelect(
  client: CustomClient,
  interaction: StringSelectMenuInteraction,
): Promise<void> {
  const configRoles = client.config.announcementRoles;
  if (!configRoles) {
    await interaction.reply({
      ...buildFeedbackPayload({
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
      ...buildFeedbackPayload({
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
      buildFeedbackPayload({
        tone: "success",
        title: selected.size > 0 ? "Preferences Updated" : "Preferences Cleared",
        body: message,
      }),
    );
  } catch (err) {
    logger.error("[InfoAnnouncementsSelect] Failed to update roles", err);
    await interaction.editReply(
      buildFeedbackPayload({
        tone: "error",
        title: "Update Failed",
        body: "Failed to update your roles. Please try again later.",
      }),
    );
  }
}
