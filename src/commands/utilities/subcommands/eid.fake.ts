import { CacheType, ChatInputCommandInteraction } from "discord.js";
import SubCommand from "../../../base/classes/SubCommand";
import CustomClient from "../../../base/classes/CustomClient";
import { createEidAttachment, EidSpoofTarget, requireEidPersona, saveEidRecord } from "../../../utils/eid/eid";

export default class EidFake extends SubCommand {
  constructor(client: CustomClient) {
    super(client, { name: "eid.fake" });
  }

  async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    if (!interaction.guild) {
      await interaction.reply({
        content: "This command only works inside a server.",
        ephemeral: true,
      });
      return;
    }

    const spoof = interaction.options.getString("spoof", true) as EidSpoofTarget;
    const persona = interaction.options.getString("persona", true);
    const nameInput = interaction.options.getString("name", false);
    const rankInput = interaction.options.getString("rank", false);

    const targetKind = (spoof ?? "civi") as "military" | "civi" | "hunter" | "opfor";
    const profile = await requireEidPersona(interaction, targetKind, persona);
    if (!profile) return;

    const { attachment, label, eidNumber, expires, companyName, paygrade, rankLabel, holderName, kind } =
      await createEidAttachment(interaction, {
        kind: "fake",
        spoof,
        nameInput,
        rankInput,
        profile: profile.data,
      });

    await saveEidRecord(
      interaction.user.id,
      {
        eidNumber,
        kind,
        companyName,
        paygrade,
        rankLabel,
        expires,
        holderName,
      },
      profile.personaKey
    );

    await interaction.reply({
      content: `Here is your ${label} (fictional) identification card.`,
      files: [attachment],
      ephemeral: true,
    });
  }
}
