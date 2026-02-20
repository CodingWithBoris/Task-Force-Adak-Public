/**
 * @file src/commands/utilities/subcommands/eid.validator.ts
 * @description Implements the eid validator command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { CacheType, ChatInputCommandInteraction } from "discord.js";
import SubCommand from "../../../base/classes/SubCommand";
import CustomClient from "../../../base/classes/CustomClient";
import {
  buildDocId,
  DocIdPayload,
  formatPaygrade,
  RealEidKind,
  toIsoDate,
  validateDocId,
} from "../../../utils/eid/eid";

export default class EidValidator extends SubCommand {
    /**
 * @description Initializes EidValidator with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "eid.validator" });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    const docId = interaction.options.getString("docid", true);
    const expiresInput = interaction.options.getString("expires", true);
    const holderName = interaction.options.getString("name", true);
    const rankLabel = interaction.options.getString("rank", true);
    const kind = (interaction.options.getString("kind", false) as RealEidKind) ?? "military";
    const companyName = interaction.options.getString("company", true);
    const paygradeInput = interaction.options.getString("paygrade", false);
    const paygrade = paygradeInput || formatPaygrade(rankLabel) || "N/A";
    const expires = toIsoDate(expiresInput);
    if (!expires) {
      await interaction.reply({
        content: "Expiration date must be in DD/MM/YYYY or DD-MM-YYYY format.",
        ephemeral: true,
      });
      return;
    }

    const payload: DocIdPayload = {
      kind,
      companyName,
      paygrade,
      expires,
      rankLabel,
      holderName,
    };

    const recomputed = buildDocId(payload);
    const isValid = validateDocId(payload, docId);

    await interaction.reply({
      content: isValid
        ? `Doc ID is valid for the provided details (${kind}). Expected: ${recomputed}`
        : `Doc ID is NOT valid for the provided details (${kind}). Expected: ${recomputed}`,
      ephemeral: true,
    });
  }
}
