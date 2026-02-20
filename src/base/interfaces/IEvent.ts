/**
 * @file src/base/interfaces/IEvent.ts
 * @description Declares the i event interface contract used to enforce consistent typing and module boundaries across TF-A code.
 */
import { Events } from "discord.js";
import CustomClient from "../classes/CustomClient";

export default interface IEvent {
    client: CustomClient;
    name: Events;
    description: string;
    once: boolean;
}