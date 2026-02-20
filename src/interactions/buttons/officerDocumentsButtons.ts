/**
 * @file src/interactions/buttons/officerDocumentsButtons.ts
 * @description Defines interaction handling for officer documents buttons, mapping Discord component/modal/select behavior to TF-A business actions.
 */
import { ButtonInteraction, MessageFlagsBitField } from "discord.js";
import CustomClient from "../../base/classes/CustomClient";
import OfficerDocumentModel, { OfficerDocumentSection } from "../../base/schemas/OfficerDocument";
import {
  buildOfficerDocumentsHome,
  buildOfficerDocumentsSection,
} from "../../utils/officerDocuments";

const PAGE_SIZE = 10;

const SECTION_KEYS = new Set<OfficerDocumentSection>(["training", "event", "company", "other"]);

/**
 * @description Checks whether valid section meets expected conditions for interaction handling.
 * @param value - Input value required to evaluate the current condition.
 * @returns True when the check passes; otherwise false.
 */
function isValidSection(value?: string | null): value is OfficerDocumentSection {
  if (!value) return false;
  return SECTION_KEYS.has(value as OfficerDocumentSection);
}

/**
 * @description Handles page for interaction handling.
 * @param value - Input value required to run this routine.
 * @param totalPages - Input total pages required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function clampPage(value: number, totalPages: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value >= totalPages) return Math.max(0, totalPages - 1);
  return value;
}

/**
 * @description Handles officer documents button for interaction handling.
 * @param client - Input client required to handle this routine.
 * @param interaction - Input interaction required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function handleOfficerDocumentsButton(
  client: CustomClient,
  interaction: ButtonInteraction
): Promise<void> {
  const isEphemeralMessage = interaction.message?.flags?.has(MessageFlagsBitField.Flags.Ephemeral) ?? false;
  if (!interaction.deferred && !interaction.replied) {
    if (isEphemeralMessage) {
      await interaction.deferUpdate();
    } else {
      await interaction.deferReply({ ephemeral: true });
    }
  }

  const parts = interaction.customId.split(":");
  if (parts[0] !== "officer_docs") {
    return;
  }

  if (parts[1] === "home") {
    const container = buildOfficerDocumentsHome();
    await interaction.editReply({
      components: [container],
      flags: MessageFlagsBitField.Flags.IsComponentsV2,
    });
    return;
  }

  const section = parts[1];
  if (!isValidSection(section)) {
    await interaction.editReply({
      content: "That document section is not available.",
    });
    return;
  }

  const pageFromId = Number(parts[2] ?? 0);
  const action = parts[3] ?? null;
  let targetPage = pageFromId;

  if (action === "next") {
    targetPage += 1;
  } else if (action === "prev") {
    targetPage -= 1;
  }

  const totalDocs = await OfficerDocumentModel.countDocuments({ section });
  const totalPages = Math.max(1, Math.ceil(totalDocs / PAGE_SIZE));
  const safePage = clampPage(targetPage, totalPages);

  const entries = await OfficerDocumentModel.find({ section })
    .sort({ createdAt: -1 })
    .skip(safePage * PAGE_SIZE)
    .limit(PAGE_SIZE)
    .lean();

  const container = buildOfficerDocumentsSection(section, entries, safePage, totalPages);
  await interaction.editReply({
    components: [container],
    flags: MessageFlagsBitField.Flags.IsComponentsV2,
  });
}
