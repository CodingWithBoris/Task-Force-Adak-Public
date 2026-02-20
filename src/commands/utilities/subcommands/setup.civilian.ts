/**
 * @file src/commands/utilities/subcommands/setup.civilian.ts
 * @description Implements the setup civilian command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { CacheType, ChatInputCommandInteraction } from "discord.js";
import SubCommand from "../../../base/classes/SubCommand";
import CustomClient from "../../../base/classes/CustomClient";
import { handleEidSetup } from "../../../utils/eid/eidSetup";
import { toIsoDate } from "../../../utils/eid/eid";

export default class SetupCivilian extends SubCommand {
    /**
 * @description Initializes SetupCivilian with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "setup.civilian" });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    const sex = interaction.options.getString("sex", false);
    const dateOfBirthInput = interaction.options.getString("date_of_birth", false);
    const placeOfBirth = interaction.options.getString("place_of_birth", false);
    if (!sex || !dateOfBirthInput || !placeOfBirth) {
      await interaction.reply({
        content: "Missing required civilian fields. Re-run the command after re-registering /setup.",
        ephemeral: true,
      });
      return;
    }
    const dateOfBirth = toIsoDate(dateOfBirthInput);
    if (!dateOfBirth) {
      await interaction.reply({
        content: "Date of birth must be in DD/MM/YYYY or DD-MM-YYYY format.",
        ephemeral: true,
      });
      return;
    }

    await handleEidSetup(interaction, "civi", {
      sex,
      dateOfBirth,
      placeOfBirth,
    });
  }
}
