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
  constructor(client: CustomClient) {
    super(client, { name: "eid.validator" });
  }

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
