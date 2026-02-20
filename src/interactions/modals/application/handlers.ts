/**
 * @file src/interactions/modals/application/handlers.ts
 * @description Defines interaction handling for handlers, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import {
  ActionRowBuilder,
  ButtonInteraction,
  ModalSubmitInteraction,
  StringSelectMenuBuilder,
  StringSelectMenuInteraction,
} from "discord.js";
import CustomClient from "../../../base/classes/CustomClient";
import {
  APPLICATION_ASSIGN_PREFIX,
  APPLICATION_ASSIGN_SELECT_PREFIX,
  APPLICATION_BUTTON_IDS,
  AssignmentRoleKey,
  ROLE_ASSIGNMENT_METADATA,
  getApplicationKindFromButton,
} from "./constants";
import { buildApplicationModal } from "./modals";
import { processApplicationModal } from "./processors";
import RosterEntryModel from "../../../base/schemas/RosterEntry";
import logger from "../../../utils/logger";
import { buildMessagePayload } from "../../../utils/messages";

/**
 * @description Handles application button for interaction handling.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Resolves when the routine has finished.
 */
export async function handleApplicationButton(interaction: ButtonInteraction) {
  if (!interaction.guild) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Guild Required",
        body: "You must run this inside the server.",
      }),
      ephemeral: true,
    });
    return;
  }
  const kind = getApplicationKindFromButton(interaction);
  if (!kind) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Unknown Application",
        body: "Unknown application type.",
      }),
      ephemeral: true,
    });
    return;
  }
  if (kind !== "enlist") {
    const modal = buildApplicationModal(kind);
    await interaction.showModal(modal);
    return;
  }

  let includeTimezone = true;
  try {
    const existing = await RosterEntryModel.findOne({ discordId: interaction.user.id })
      .select({ timezone: 1 })
      .lean();
    if (existing?.timezone) {
      includeTimezone = false;
    }
  } catch (err) {
    logger.warn("[ApplicationModal] Failed to lookup saved timezone", err);
  }

  const modal = buildApplicationModal(kind, { includeTimezone });
  await interaction.showModal(modal);
}

/**
 * @description Handles application modal submit for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Resolves when the routine has finished.
 */
export async function handleApplicationModalSubmit(client: CustomClient, interaction: ModalSubmitInteraction) {
  if (!interaction.guild) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Guild Required",
        body: "This modal can only be used inside the server.",
      }),
      ephemeral: true,
    });
    return;
  }

  await processApplicationModal(client, interaction);
}

/**
 * @description Handles application assignment button for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Resolves when the routine has finished.
 */
export async function handleApplicationAssignmentButton(client: CustomClient, interaction: ButtonInteraction) {
  if (!interaction.guild) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Guild Required",
        body: "This action must be used inside the server.",
      }),
      ephemeral: true,
    });
    return;
  }

  if (!interaction.memberPermissions?.has("ManageRoles")) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Permission Required",
        body: "You need Manage Roles to approve these applications.",
      }),
      ephemeral: true,
    });
    return;
  }

  const [, roleKey, targetId] = interaction.customId.split(":");
  if (!roleKey || !targetId) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Invalid Action",
        body: "Malformed approve button.",
      }),
      ephemeral: true,
    });
    return;
  }

  if (!isAssignmentRole(roleKey as AssignmentRoleKey)) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Unknown Approval",
        body: "Unknown approval type.",
      }),
      ephemeral: true,
    });
    return;
  }

  if (roleKey !== "guest") {
    const options = buildFactionOptions(client.config);
    if (!options.length) {
      await interaction.reply({
        ...buildMessagePayload({
          tone: "error",
          title: "Configuration Missing",
          body: "No allied factions are configured. Add them to config.alliedFactionPostfixes first.",
        }),
        ephemeral: true,
      });
      return;
    }

    const select = new StringSelectMenuBuilder()
      .setCustomId(`${APPLICATION_ASSIGN_SELECT_PREFIX}:${roleKey}:${targetId}:${interaction.message.id}`)
      .setPlaceholder("Select the faction they represent")
      .addOptions(options.slice(0, 25));

    const prompt = buildMessagePayload({
      tone: "info",
      title: "Select Faction",
      body: "Select the applicant's faction to complete approval.",
    });

    await interaction.reply({
      ...prompt,
      components: [...prompt.components, new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select)],
      ephemeral: true,
    });
    return;
  }

  await assignApplicationRoles(
    client,
    interaction,
    roleKey as AssignmentRoleKey,
    targetId,
    "",
    undefined,
    interaction.message.id,
  );
}

/**
 * @description Handles application assignment select for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Resolves when the routine has finished.
 */
export async function handleApplicationAssignmentSelect(client: CustomClient, interaction: StringSelectMenuInteraction) {
  if (!interaction.guild) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Guild Required",
        body: "This action must be used inside the server.",
      }),
      ephemeral: true,
    });
    return;
  }

  if (!interaction.memberPermissions?.has("ManageRoles")) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Permission Required",
        body: "You need Manage Roles to approve these applications.",
      }),
      ephemeral: true,
    });
    return;
  }

  const [, roleKey, targetId, reviewMessageId] = interaction.customId.split(":");
  if (!roleKey || !targetId || !reviewMessageId) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Invalid Action",
        body: "Malformed approval selector.",
      }),
      ephemeral: true,
    });
    return;
  }

  if (!isAssignmentRole(roleKey as AssignmentRoleKey) || roleKey === "guest") {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Unknown Approval",
        body: "Unknown approval type.",
      }),
      ephemeral: true,
    });
    return;
  }

  const factionRoleId = interaction.values[0];
  const factionLabel = client.config.alliedFactionPostfixes?.[factionRoleId] ?? factionRoleId;
  const suffix = ` (Faction: ${factionLabel})`;
  await assignApplicationRoles(
    client,
    interaction,
    roleKey as AssignmentRoleKey,
    targetId,
    suffix,
    factionRoleId,
    reviewMessageId,
  );
}

/**
 * @description Builds role set for interaction handling.
 * @param cfg - Input cfg required to build the required output.
 * @param key - Input key required to build the required output.
 * @param extraRoleId - Input extra role id required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildRoleSet(cfg: CustomClient["config"], key: AssignmentRoleKey, extraRoleId?: string) {
  const metadata = ROLE_ASSIGNMENT_METADATA[key];
  const rankMapping = cfg.rankRoles ?? cfg.RankSystem ?? {};
  const targetRoleId = rankMapping[metadata.rankKey];
  const guestRoleId = rankMapping["G"];
  const factionSep = cfg.FactionSeperator;

  const roleIds = new Set<string>();
  if (targetRoleId) roleIds.add(targetRoleId);
  if (guestRoleId) roleIds.add(guestRoleId);
  if (factionSep) roleIds.add(factionSep);
  if (extraRoleId) roleIds.add(extraRoleId);
  return { roleIds, label: metadata.label };
}

/**
 * @description Builds faction options for interaction handling.
 * @param config - Input config required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildFactionOptions(config: CustomClient["config"]) {
  return Object.entries(config.alliedFactionPostfixes ?? {}).map(([roleId, postfix]) => ({
    label: postfix,
    value: roleId,
  }));
}

/**
 * @description Handles application roles for interaction handling.
 * @param client - Input client required to run this routine.
 * @param interaction - Input interaction required to run this routine.
 * @param roleKey - Input role key required to run this routine.
 * @param targetId - Input target id required to run this routine.
 * @param detailSuffix - Input detail suffix required to run this routine.
 * @param extraRoleId - Input extra role id required to run this routine.
 * @param reviewMessageId - Input review message id required to run this routine.
 * @returns Resolves when the routine has finished.
 */
async function assignApplicationRoles(
  client: CustomClient,
  interaction: ButtonInteraction | ModalSubmitInteraction | StringSelectMenuInteraction,
  roleKey: AssignmentRoleKey,
  targetId: string,
  detailSuffix = "",
  extraRoleId?: string,
  reviewMessageId?: string,
) {
  const cfg = client.config;
  const guildMember = await interaction.guild?.members.fetch(targetId).catch(() => null);
  if (!guildMember) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Member Not Found",
        body: "Could not find that member. They may have left.",
      }),
      ephemeral: true,
    });
    return;
  }

  const roleInfo = buildRoleSet(cfg, roleKey, extraRoleId);
  if (!roleInfo.roleIds.size) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Configuration Missing",
        body: "No valid roles are configured for this action. Update config to continue.",
      }),
      ephemeral: true,
    });
    return;
  }

  try {
    for (const roleId of roleInfo.roleIds) {
      if (!guildMember.roles.cache.has(roleId)) {
        await guildMember.roles.add(roleId, "Approved allied/guest application");
      }
    }
    await interaction.reply({
      ...buildMessagePayload({
        tone: "success",
        title: "Roles Assigned",
        body: `Assigned ${roleInfo.label} roles to ${guildMember.user.tag}.${detailSuffix}`,
      }),
      ephemeral: true,
    });
    if (reviewMessageId && interaction.channel?.isTextBased()) {
      const reviewMessage = await interaction.channel.messages.fetch(reviewMessageId).catch(() => null);
      await reviewMessage?.edit({ components: [] }).catch(() => null);
    }
  } catch (err) {
    logger.error("[ApplicationModal] Failed to assign allied/guest roles", err);
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Role Assignment Failed",
        body: "Something went wrong while assigning roles. Check my permissions and try again.",
      }),
      ephemeral: true,
    });
  }
}

/**
 * @description Checks whether assignment role meets expected conditions for interaction handling.
 * @param key - Input key required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
function isAssignmentRole(key: AssignmentRoleKey): key is AssignmentRoleKey {
  return key in ROLE_ASSIGNMENT_METADATA;
}

export { APPLICATION_BUTTON_IDS, APPLICATION_ASSIGN_PREFIX, APPLICATION_ASSIGN_SELECT_PREFIX } from "./constants";
