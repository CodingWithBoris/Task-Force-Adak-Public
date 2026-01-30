import { CacheType, ChatInputCommandInteraction } from "discord.js";
import SubCommand from "../../../base/classes/SubCommand";
import CustomClient from "../../../base/classes/CustomClient";
import {
  addMonths,
  createEidAttachment,
  formatDate,
  formatDisplayDate,
  getLastEidForKind,
  requireEidPersona,
  saveEidRecord,
  EidKind,
} from "../../../utils/eid/eid";

export default class EidRenew extends SubCommand {
  constructor(client: CustomClient) {
    super(client, { name: "eid.renew" });
  }

  async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    if (!interaction.guild) {
      await interaction.reply({
        content: "This command only works inside a server.",
        ephemeral: true,
      });
      return;
    }

    const persona = interaction.options.getString("persona", true);
    const targetKind = interaction.options.getString("kind", true) as "military" | "civi" | "hunter" | "opfor";
    const profile = await requireEidPersona(interaction, targetKind, persona);
    if (!profile) return;

    const last = getLastEidForKind(profile.profile, targetKind, persona);
    if (!last) {
      await interaction.reply({
        content: `No ${targetKind.toUpperCase()} EID on file to renew for ${profile.personaName}. Generate one first, then run \`/eid renew kind:${targetKind}\`.`,
        ephemeral: true,
      });
      return;
    }

    const newExpiry = formatDate(addMonths(last.expiresAt ?? new Date(), 6));
    const lastKind: EidKind = (last.kind as EidKind) ?? targetKind;

    const { attachment, label, eidNumber, companyName, paygrade, rankLabel, holderName, kind } =
      await createEidAttachment(interaction, {
        kind: lastKind,
        profile: profile.data,
        expiresOverride: newExpiry,
        overrides: {
          holderName: last.holderName || `${profile.data.firstName} ${profile.data.lastName}`,
          companyName: last.companyName || "Unknown",
          rankLabel: last.rankLabel,
          paygrade: last.paygrade,
          avatarUrl: profile.data.photoUrl,
        },
      });

    await saveEidRecord(
      interaction.user.id,
      {
        eidNumber,
        kind,
        companyName,
        paygrade,
        rankLabel,
        expires: newExpiry,
        holderName,
      },
      profile.personaKey
    );

    await interaction.reply({
      content: `Renewed your ${label}. New expiration date: ${formatDisplayDate(newExpiry)}.`,
      files: [attachment],
      ephemeral: true,
    });
  }
}
