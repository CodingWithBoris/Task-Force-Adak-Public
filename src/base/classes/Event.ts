/**
 * @file src/base/classes/Event.ts
 * @description Defines the event base class used to encapsulate reusable architecture behavior across TF-A commands and events.
 */
import { Events } from "discord.js";
import IEvent from "../interfaces/IEvent";
import CustomClient from "./CustomClient";
import IEventOptions from "../interfaces/IEventOptions";

export default class Event implements IEvent{
    client: CustomClient;
    name: Events;
    description: string;
    once: boolean;

        /**
 * @description Initializes Event with dependencies required for module execution.
 * @param client - Input client required to run this routine.
 * @param options - Input options required to run this routine.
 */
constructor(client: CustomClient, options: IEventOptions){
        this.client = client;
        this.name = options.name;
        this.description = options.description;
        this.once = options.once;
    }

        /**
 * @description Executes the main routine for module execution.
 * @param args - Input args required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
Execute(...args: any): void {
    }
}