/**
 * @file src/base/interfaces/IEventOptions.ts
 * @description Declares the i event options interface contract used to enforce consistent typing and module boundaries across TF-A code.
 */
import { Events } from "discord.js";

export default interface IEventOptions {
    name: Events;
    description: string;
    once: boolean;
}