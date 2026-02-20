/**
 * @file src/commands/utilities/subcommands/eid.military.ts
 * @description Implements the eid military command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { CacheType, ChatInputCommandInteraction } from "discord.js";
import SubCommand from "../../../base/classes/SubCommand";
import CustomClient from "../../../base/classes/CustomClient";
import {
  createEidAttachment,
  requireEidPersona,
  saveEidRecord,
} from "../../../utils/eid/eid";
import { eidGenerationLimiter } from "../../../utils/RateLimiter";
import MetricsService from "../../../utils/MetricsService";

export default class EidMilitary extends SubCommand {
    /**
 * @description Initializes EidMilitary with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "eid.military" });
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
    const nameInput = interaction.options.getString("name", false);
    const rankInput = interaction.options.getString("rank", false);

    const profile = await requireEidPersona(interaction, "military", persona);
    if (!profile) return;

    const { attachment, label, eidNumber, expires, companyName, paygrade, rankLabel, holderName, kind } =
      await createEidAttachment(interaction, {
        kind: "military",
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

    void MetricsService.trackEidGeneration(
      interaction.user.id,
      kind,
      true,
      interaction.guildId ?? undefined,
    );

    await interaction.reply({ files: [attachment], ephemeral: true });
  }
}
