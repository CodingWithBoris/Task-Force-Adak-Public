/**
 * @file src/interactions/buttons/uniformButtons.ts
 * @description Defines interaction handling for uniform buttons, mapping Discord component/modal/select behavior to TF-A business actions.
 */
// src/interactions/buttons/uniformButtons.ts
import {
  ButtonInteraction,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlagsBitField,
  InteractionReplyOptions,
  InteractionUpdateOptions,
  InteractionEditReplyOptions,
  SeparatorBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
} from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import { companyUniforms } from "../components/uniforms";
import { UniformVariant } from "../components/uniforms/types";
import { buildMessagePayload } from "../../utils/messages";

const companyKeyAliases: Record<string, string> = {
  diamond: "diamonds",
  diamonds: "diamonds",
  spade: "spades",
  spades: "spades",
  club: "clubs",
  clubs: "clubs",
  heart: "hearts",
  hearts: "hearts",
  hhc: "hhc",
  "tf-a hhc": "hhc",
  "tfa hhc": "hhc",
  "task force hhc": "hhc",
};

/**
 * @description Handles company key for interaction handling.
 * @param key - Input key required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function canonicalCompanyKey(key: string | null | undefined): string | null {
  if (!key) return null;
  const lower = key.toLowerCase();
  return companyKeyAliases[lower] ?? lower;
}

/**
 * @description Handles company key for interaction handling.
 * @param input - Input input required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeCompanyKey(input?: string | null): string | null {
  if (!input) return null;
  const normalized = companyKeyAliases[input.toLowerCase()] ?? input.toLowerCase();
  return companyUniforms[normalized] ? normalized : null;
}

/**
 * @description Retrieves company role entries for interaction handling.
 * @param config - Input config required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getCompanyRoleEntries(config: any): Array<[string, string]> {
  const raw = config.Companies ?? config.companies ?? {};
  const entries: Array<[string, string]> = [];

  for (const [name, roleId] of Object.entries(raw)) {
    const normalized = normalizeCompanyKey(name);
    if (!normalized) continue;
    entries.push([normalized, String(roleId)]);
  }

  return entries;
}

/**
 * @description Handles company key for interaction handling.
 * @param client - Input client required to run this routine.
 * @param interaction - Input interaction required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function determineCompanyKey(client: CustomClient, interaction: ButtonInteraction): string | null {
  const member = interaction.member;
  if (!member || !("roles" in (member as any))) return null;
  const roleCache = (member as any).roles?.cache;
  if (!roleCache) return null;

  for (const [key, roleId] of getCompanyRoleEntries(client.config)) {
    if (roleCache.has(roleId)) {
      return canonicalCompanyKey(key);
    }
  }

  return null;
}

/**
 * @description Builds button rows for interaction handling.
 * @param buttons - Input buttons required to build the required output.
 * @param maxPerRow - Input max per row required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildButtonRows(buttons: ButtonBuilder[], maxPerRow = 5): ActionRowBuilder<ButtonBuilder>[] {
  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  for (let i = 0; i < buttons.length; i += maxPerRow) {
    rows.push(new ActionRowBuilder<ButtonBuilder>().addComponents(...buttons.slice(i, i + maxPerRow)));
  }
  return rows;
}

/**
 * @description Builds nav rows for interaction handling.
 * @param variants - Input variants required to build the required output.
 * @param activeId - Input active id required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildNavRows(variants: UniformVariant[], activeId: string): ActionRowBuilder<ButtonBuilder>[] {
  const buttons: ButtonBuilder[] = [];
  for (const variant of variants) {
    if (variant.showInNav === false) continue;
    buttons.push(
      new ButtonBuilder()
        .setCustomId(variant.customId)
        .setLabel(variant.label)
        .setStyle(variant.customId === activeId ? ButtonStyle.Primary : ButtonStyle.Secondary),
    );
  }
  return buildButtonRows(buttons);
}

/**
 * @description Builds company rows for interaction handling.
 * @param activeCompany - Input active company required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildCompanyRows(activeCompany: string): ActionRowBuilder<ButtonBuilder>[] {
  const buttons: ButtonBuilder[] = [];
  for (const company of Object.keys(companyUniforms)) {
    buttons.push(
      new ButtonBuilder()
        .setCustomId(`uniform_switch_${company}`)
        .setLabel(company.charAt(0).toUpperCase() + company.slice(1))
        .setStyle(company === activeCompany ? ButtonStyle.Primary : ButtonStyle.Secondary),
    );
  }
  return buildButtonRows(buttons);
}

/**
 * @description Retrieves formal variant for interaction handling.
 * @param companyKey - Input company key required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getFormalVariant(companyKey: string): UniformVariant | undefined {
  return companyUniforms[companyKey]?.find((variant) => variant.category === "formal");
}

/**
 * @description Builds formal rows for interaction handling.
 * @param activeCompany - Input active company required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildFormalRows(activeCompany: string): ActionRowBuilder<ButtonBuilder>[] {
  const buttons: ButtonBuilder[] = [];
  for (const company of Object.keys(companyUniforms)) {
    const formal = getFormalVariant(company);
    if (!formal) continue;
    buttons.push(
      new ButtonBuilder()
        .setCustomId(`uniform_formal_${company}`)
        .setLabel(`${company.charAt(0).toUpperCase() + company.slice(1)} Formal`)
        .setStyle(company === activeCompany ? ButtonStyle.Primary : ButtonStyle.Secondary),
    );
  }
  return buildButtonRows(buttons);
}

const separator = new SeparatorBuilder().setDivider(true).setSpacing(1);

type UniformResponseMode = "reply" | "edit" | "update";

/**
 * @description Sends uniform payload for interaction handling.
 * @param interaction - Input interaction required to send outgoing data.
 * @param payload - Input payload required to send outgoing data.
 * @param mode - Input mode required to send outgoing data.
 * @returns Completes after applying side effects for this routine.
 */
async function sendUniformPayload(
  interaction: ButtonInteraction,
  payload: InteractionReplyOptions,
  mode: UniformResponseMode,
): Promise<void> {
  if (mode === "update") {
    await interaction.update(payload as InteractionUpdateOptions);
    return;
  }
  if (mode === "reply") {
    await interaction.reply(payload);
    return;
  }
  const { ephemeral, ...rest } = payload;
  await interaction.editReply(rest as InteractionEditReplyOptions);
}

/**
 * @description Handles with uniform for interaction handling.
 * @param interaction - Input interaction required to run this routine.
 * @param companyKey - Input company key required to run this routine.
 * @param variants - Input variants required to run this routine.
 * @param active - Input active required to run this routine.
 * @param method - Input method required to run this routine.
 * @returns Resolves when the routine has finished.
 */
async function replyWithUniform(
  interaction: ButtonInteraction,
  companyKey: string,
  variants: UniformVariant[],
  active: UniformVariant,
  method: UniformResponseMode,
) {
  const navRows = buildNavRows(variants, active.customId);
  const companyRows = buildCompanyRows(companyKey);
  const formalRows = buildFormalRows(companyKey);
  const container = active.build();
  const showFormalRows = active.category === "formal" && formalRows.length > 0;
  if (!showFormalRows && navRows.length > 0) {
    navRows.forEach((row) => container.addActionRowComponents(row));
  }
  if (showFormalRows) {
    formalRows.forEach((row) => container.addActionRowComponents(row));
  }
  container.addSeparatorComponents(separator);
  if (!showFormalRows && companyRows.length > 0) {
    companyRows.forEach((row) => container.addActionRowComponents(row));
  }


  const payload: InteractionReplyOptions = {
    flags: MessageFlagsBitField.Flags.IsComponentsV2,
    components: [container],
  };

  if (method === "reply") {
    payload.ephemeral = true;
  }

  await sendUniformPayload(interaction, payload, method);
}

/**
 * @description Handles uniform panel for interaction handling.
 * @param client - Input client required to run this routine.
 * @param interaction - Input interaction required to run this routine.
 * @param opts - Input opts required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function openUniformPanel(
  client: CustomClient,
  interaction: ButtonInteraction,
  opts?: { companyKey?: string; requireRole?: boolean; responseMode?: "reply" | "edit" },
): Promise<void> {
  const responseMode: "reply" | "edit" =
    opts?.responseMode ?? (interaction.deferred || interaction.replied ? "edit" : "reply");
  const key = normalizeCompanyKey(opts?.companyKey ?? determineCompanyKey(client, interaction));
  if (!key) {
    if (opts?.requireRole === false) {
          const notFoundPayload = buildMessagePayload({
      tone: "error",
      title: "Uniform Not Found",
      body: "Uniform set not found.",
    });
    await sendUniformPayload(
      interaction,
      {
        ...notFoundPayload,
        ephemeral: responseMode === "reply",
      },
      responseMode,
    );
      return;
    }
    const container = new ContainerBuilder().addTextDisplayComponents(
      new TextDisplayBuilder().setContent("You do not have a company role. Choose one below to view its uniforms."),
    );
    buildCompanyRows("").forEach((row) => container.addActionRowComponents(row));
    await sendUniformPayload(
      interaction,
      {
        flags: MessageFlagsBitField.Flags.IsComponentsV2,
        components: [container],
        ephemeral: responseMode === "reply",
      },
      responseMode,
    );
    return;
  }

  const variants = companyUniforms[key];
  if (!variants || variants.length === 0) {
      const missingPayload = buildMessagePayload({
    tone: "error",
    title: "Uniforms Unavailable",
    body: "Uniform layouts for your company are not configured yet.",
  });
  await sendUniformPayload(
    interaction,
    {
      ...missingPayload,
      ephemeral: responseMode === "reply",
    },
    responseMode,
  );
    return;
  }

  await replyWithUniform(interaction, key, variants, variants[0], responseMode);
}

/**
 * @description Handles uniform button for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleUniformButton(client: CustomClient, interaction: ButtonInteraction): Promise<void> {
  const id = interaction.customId;
  if (id.startsWith("uniform_switch_")) {
    const companyKey = canonicalCompanyKey(id.replace("uniform_switch_", ""));
    if (!companyKey) {
      await interaction.reply({
        ...buildMessagePayload({
          tone: "error",
          title: "Uniform Not Found",
          body: "Uniform set not found.",
        }),
        ephemeral: true,
      });
      return;
    }
    const variants = companyUniforms[companyKey];
    if (!variants || variants.length === 0) {
      await interaction.reply({
        ...buildMessagePayload({
          tone: "error",
          title: "Uniform Not Found",
          body: "Uniform set not found.",
        }),
        ephemeral: true,
      });
      return;
    }
    await replyWithUniform(interaction, companyKey, variants, variants[0], "update");
    return;
  }
  if (id.startsWith("uniform_formal_")) {
    const companyKey = canonicalCompanyKey(id.replace("uniform_formal_", ""));
    if (!companyKey) {
      await interaction.reply({
        ...buildMessagePayload({
          tone: "error",
          title: "Uniform Unavailable",
          body: "Formal uniform not available.",
        }),
        ephemeral: true,
      });
      return;
    }
    const variants = companyUniforms[companyKey];
    const formal = getFormalVariant(companyKey);
    if (!variants || !formal) {
      await interaction.reply({
        ...buildMessagePayload({
          tone: "error",
          title: "Uniform Unavailable",
          body: "Formal uniform not available.",
        }),
        ephemeral: true,
      });
      return;
    }
    await replyWithUniform(interaction, companyKey, variants, formal, "update");
    return;
  }
  if (id.startsWith("uniform_operational_")) {
    const companyKey = canonicalCompanyKey(id.replace("uniform_operational_", ""));
    if (!companyKey) {
      await interaction.reply({
        ...buildMessagePayload({
          tone: "error",
          title: "Uniform Not Found",
          body: "Uniform set not found.",
        }),
        ephemeral: true,
      });
      return;
    }
    const variants = companyUniforms[companyKey];
    if (!variants || variants.length === 0) {
      await interaction.reply({
        ...buildMessagePayload({
          tone: "error",
          title: "Uniform Not Found",
          body: "Uniform set not found.",
        }),
        ephemeral: true,
      });
      return;
    }
    await replyWithUniform(interaction, companyKey, variants, variants[0], "update");
    return;
  }
  const parts = id.split("_"); // uniform_spades_combat
  if (parts.length < 3) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Invalid Request",
        body: "Invalid uniform request.",
      }),
      ephemeral: true,
    });
    return;
  }
  const companyKey = canonicalCompanyKey(parts[1]);
  if (!companyKey) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Uniform Not Found",
        body: "Uniform set not found.",
      }),
      ephemeral: true,
    });
    return;
  }
  const variants = companyUniforms[companyKey];
  if (!variants) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Uniform Not Found",
        body: "Uniform set not found.",
      }),
      ephemeral: true,
    });
    return;
  }

  const variant = variants.find((v) => v.customId === id);
  if (!variant) {
    await interaction.reply({
      ...buildMessagePayload({
        tone: "error",
        title: "Uniform Unavailable",
        body: "Uniform variant unavailable.",
      }),
      ephemeral: true,
    });
    return;
  }

  await replyWithUniform(interaction, companyKey, variants, variant, "update");
}
