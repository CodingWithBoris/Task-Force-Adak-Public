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
import { buildFeedbackPayload } from "../../utils/feedback";

const companyKeyAliases: Record<string, string> = {
  diamond: "diamonds",
  diamonds: "diamonds",
  spade: "spades",
  spades: "spades",
  club: "clubs",
  clubs: "clubs",
  heart: "hearts",
  hearts: "hearts",
};

function canonicalCompanyKey(key: string | null | undefined): string | null {
  if (!key) return null;
  const lower = key.toLowerCase();
  return companyKeyAliases[lower] ?? lower;
}

function normalizeCompanyKey(input?: string | null): string | null {
  if (!input) return null;
  const normalized = companyKeyAliases[input.toLowerCase()] ?? input.toLowerCase();
  return companyUniforms[normalized] ? normalized : null;
}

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

function buildNavRow(variants: UniformVariant[], activeId: string): ActionRowBuilder<ButtonBuilder> {
  const row = new ActionRowBuilder<ButtonBuilder>();
  for (const variant of variants) {
    if (variant.showInNav === false) continue;
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(variant.customId)
        .setLabel(variant.label)
        .setStyle(variant.customId === activeId ? ButtonStyle.Primary : ButtonStyle.Secondary),
    );
  }
  return row;
}

function buildCompanyRow(activeCompany: string): ActionRowBuilder<ButtonBuilder> {
  const row = new ActionRowBuilder<ButtonBuilder>();
  for (const company of Object.keys(companyUniforms)) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`uniform_switch_${company}`)
        .setLabel(company.charAt(0).toUpperCase() + company.slice(1))
        .setStyle(company === activeCompany ? ButtonStyle.Primary : ButtonStyle.Secondary),
    );
  }
  return row;
}

function getFormalVariant(companyKey: string): UniformVariant | undefined {
  return companyUniforms[companyKey]?.find((variant) => variant.category === "formal");
}

function buildFormalRow(activeCompany: string): ActionRowBuilder<ButtonBuilder> {
  const row = new ActionRowBuilder<ButtonBuilder>();
  for (const company of Object.keys(companyUniforms)) {
    const formal = getFormalVariant(company);
    if (!formal) continue;
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`uniform_formal_${company}`)
        .setLabel(`${company.charAt(0).toUpperCase() + company.slice(1)} Formal`)
        .setStyle(company === activeCompany ? ButtonStyle.Primary : ButtonStyle.Secondary),
    );
  }
  return row;
}

const separator = new SeparatorBuilder().setDivider(true).setSpacing(1);

type UniformResponseMode = "reply" | "edit" | "update";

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

async function replyWithUniform(
  interaction: ButtonInteraction,
  companyKey: string,
  variants: UniformVariant[],
  active: UniformVariant,
  method: UniformResponseMode,
) {
  const navRow = buildNavRow(variants, active.customId);
  const companyRow = buildCompanyRow(companyKey);
  const formalRow = buildFormalRow(companyKey);
  const container = active.build();
  const showFormalRow = active.category === "formal" && formalRow.components.length > 0;
  if (!showFormalRow && navRow.components.length > 0) {
    container.addActionRowComponents(navRow);
  }
  if (showFormalRow) {
    container.addActionRowComponents(formalRow);
  }
  container.addSeparatorComponents(separator);
  if (!showFormalRow && companyRow.components.length > 0) {
    container.addActionRowComponents(companyRow);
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
          const notFoundPayload = buildFeedbackPayload({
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
    container.addActionRowComponents(buildCompanyRow(""));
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
      const missingPayload = buildFeedbackPayload({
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

export async function handleUniformButton(client: CustomClient, interaction: ButtonInteraction): Promise<void> {
  const id = interaction.customId;
  if (id.startsWith("uniform_switch_")) {
    const companyKey = canonicalCompanyKey(id.replace("uniform_switch_", ""));
    if (!companyKey) {
      await interaction.reply({
        ...buildFeedbackPayload({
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
        ...buildFeedbackPayload({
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
        ...buildFeedbackPayload({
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
        ...buildFeedbackPayload({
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
        ...buildFeedbackPayload({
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
        ...buildFeedbackPayload({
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
      ...buildFeedbackPayload({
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
      ...buildFeedbackPayload({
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
      ...buildFeedbackPayload({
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
      ...buildFeedbackPayload({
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
