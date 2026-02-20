/**
 * @file src/commands/utilities/subcommands/setup.military.ts
 * @description Implements the setup military command flow, including interaction parsing, permission checks, validation, and response handling for TF-A operations.
 */
import { CacheType, ChatInputCommandInteraction } from "discord.js";
import SubCommand from "../../../base/classes/SubCommand";
import CustomClient from "../../../base/classes/CustomClient";
import { handleEidSetup } from "../../../utils/eid/eidSetup";

export default class SetupMilitary extends SubCommand {
    /**
 * @description Initializes SetupMilitary with dependencies required for command processing.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, { name: "setup.military" });
  }

    /**
 * @description Executes the main routine for command processing.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
async Execute(interaction: ChatInputCommandInteraction<CacheType>): Promise<void> {
    await handleEidSetup(interaction, "military");
  }
}
