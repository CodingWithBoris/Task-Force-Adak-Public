/**
 * @file src/commands/utilities/subcommands/eid.renew.ts
 * @description Implements the eid renew command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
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
import { eidGenerationLimiter } from "../../../utils/RateLimiter";
import MetricsService from "../../../utils/MetricsService";

export default class EidRenew extends SubCommand {
    /**
 * @description Initializes EidRenew with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "eid.renew" });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    if (!interaction.guild) {
      await interaction.reply({
        content: "This command only works inside a server.",
        ephemeral: true,
      });
      return;
    }

    const allowed = await eidGenerationLimiter.checkLimit(interaction.user.id, "eid_generation");
    if (!allowed) {
      const waitTime = Math.ceil(
        eidGenerationLimiter.getRemainingTime(interaction.user.id, "eid_generation") / 1000,
      );
      await interaction.reply({
        content: `Rate limit exceeded. Please wait ${waitTime} seconds before trying again.`,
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

    void MetricsService.trackEidGeneration(
      interaction.user.id,
      kind,
      true,
      interaction.guildId ?? undefined,
    );

    await interaction.reply({ files: [attachment], ephemeral: true });
  }
}
