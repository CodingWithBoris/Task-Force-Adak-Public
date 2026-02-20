/**
 * @file src/base/classes/Command.ts
 * @description Defines the command base class used to encapsulate reusable architecture behavior across TF-A commands and events.
 */
import { ChatInputCommandInteraction, AutocompleteInteraction, CacheType } from "discord.js";
import Category from "../enums/Category";
import ICommand from "../interfaces/ICommand";
import CustomClient from "./CustomClient";
import ICommandOptions from "../interfaces/ICommandOptions";

export default class Command implements ICommand{
    client: CustomClient;
    name: string;
    description: string;
    category: Category;
    default_member_permissions: bigint;
    dm_permission: boolean;
    cooldown: number;
    options: object;
    
        /**
 * @description Initializes Command with dependencies required for module execution.
 * @param client - Input client required to run this routine.
 * @param options - Input options required to run this routine.
 */
constructor(client: CustomClient, options: ICommandOptions) {
        this.client = client;
        this.name = options.name;
        this.description = options.description;
        this.category = options.category;
        this.default_member_permissions = options.default_member_permissions;
        this.dm_permission = options.dm_permission;
        this.cooldown = options.cooldown;
        this.options = options.options;
    }
    
    
        /**
 * @description Executes the main routine for module execution.
 * @param interaction - Input interaction required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
Execute(interaction: ChatInputCommandInteraction<CacheType>): void {
    }
        /**
 * @description Handles complete for module execution.
 * @param interaction - Input interaction required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
AutoComplete(interaction: AutocompleteInteraction<CacheType>): void {
    }

}