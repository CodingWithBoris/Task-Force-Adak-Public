/**
 * @file src/base/interfaces/IHandler.ts
 * @description Declares the i handler interface contract used to enforce consistent typing and module boundaries across TF-A code.
 */
export default interface IHandler {
    LoadEvents(): Promise<void>;
    LoadCommands(): Promise<void>;
}
