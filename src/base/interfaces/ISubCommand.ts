/**
 * @file src/base/interfaces/ISubCommand.ts
 * @description Declares the i sub command interface contract used to enforce consistent typing and module boundaries across TF-A code.
 */
import { ChatInputCommandInteraction } from "discord.js";
import CustomClient from "../classes/CustomClient";

export default interface ISubCommand {
    client: CustomClient;
    name: string;

    Execute(interaction: ChatInputCommandInteraction): void
}