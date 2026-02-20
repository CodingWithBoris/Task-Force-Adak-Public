/**
 * @file src/base/classes/Handler.ts
 * @description Defines the handler base class used to encapsulate reusable architecture behavior across TF-A commands and events.
 */
import { glob } from "glob";
import IHandler from "../interfaces/IHandler";
import path from "path";
import CustomClient from "./CustomClient";
import Event from "./Event";
import Command from "./Command";
import SubCommand from "./SubCommand";
import logger from "../../utils/logger";

export default class Handler implements IHandler {
  client: CustomClient;
    /**
 * @description Initializes Handler with dependencies required for module execution.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    this.client = client;
  }
    /**
 * @description Loads events for module execution.
 * @returns Resolves when the routine has finished.
 */
async LoadEvents() {
    const files = (await glob(`build/events/**/*.js`)).map((filePath) =>
      path.resolve(filePath)
    );

    await Promise.all(files.map(async (file: string) => {
      const event: Event = new (await import(file)).default(this.client);

      if (!event.name)
        return (
          delete require.cache[require.resolve(file)] &&
          logger.warn(`${file.split("/").pop()} does not have name.`)
        );

            /**
 * @description Executes the main routine for module execution.
 * @param args - Input args required to execute the routine.
 * @returns Returns the computed result for this routine.
 */
const execute = (...args: any) => event.Execute(...args);

      // @ts-ignore
      if (event.once) this.client.once(event.name, execute);
      // @ts-ignore
      else this.client.on(event.name, execute);

      return delete require.cache[require.resolve(file)];
    }));
  }
    /**
 * @description Loads commands for module execution.
 * @returns Resolves when the routine has finished.
 */
async LoadCommands() {
    const files = (await glob(`build/commands/**/*.js`)).map((filePath) =>
      path.resolve(filePath)
    );

    await Promise.all(files.map(async (file: string) => {
      const command: Command | SubCommand = new (await import(file)).default(
        this.client
      );

      if (!command.name)
        return (
          delete require.cache[require.resolve(file)] &&
          logger.warn(`${file.split("/").pop()} does not have name.`)
        );

      if (file.split("/").pop()?.split(".")[2])
        return this.client.subCommands.set(command.name, command);

      this.client.commands.set(command.name, command as Command);

      return delete require.cache[require.resolve(file)];
    }));
  }
}
