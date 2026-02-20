/**
 * @file src/base/classes/SubCommand.ts
 * @description Defines the sub command base class used to encapsulate reusable architecture behavior across TF-A commands and events.
 */
import { CacheType, ChatInputCommandInteraction } from "discord.js";
import ISubCommand from "../interfaces/ISubCommand";
import CustomClient from "./CustomClient";
import ISubCommandOptions from "../interfaces/ISubCommandOptions";

export default class SubCommand implements ISubCommand{
    client: CustomClient;
    name: string;


        /**
 * @description Initializes SubCommand with dependencies required for module execution.
 * @param client - Input client required to run this routine.
 * @param options - Input options required to run this routine.
 */
constructor(client: CustomClient, options: ISubCommandOptions) {
        this.client = client;
        this.name = options.name;
    }

        /**
 * @description Executes the main routine for module execution.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
Execute(interaction: ChatInputCommandInteraction<CacheType>): void {
    }

}