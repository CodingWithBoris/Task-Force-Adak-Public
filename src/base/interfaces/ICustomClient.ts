/**
 * @file src/base/interfaces/ICustomClient.ts
 * @description Declares the i custom client interface contract used to enforce consistent typing and module boundaries across TF-A code.
 */
import { Collection } from "discord.js";
import Command from "../classes/Command";
import IConfig from "./IConfig";
import SubCommand from "../classes/SubCommand";
import StickyMessageManager from "../../utils/stickyMessage";
import DepartmentSyncService from "../services/DepartmentSyncService";
import CaseDocSyncService from "../services/CaseDocSyncService";

export default interface ICustomClient {
    config: IConfig;
    commands: Collection<string, Command>;
    subCommands: Collection<string, SubCommand>;
    cooldowns: Collection<string, Collection<string, number>>;
    developerMode: boolean;
    stickyMessages: StickyMessageManager;
    departmentSyncService?: DepartmentSyncService;
    caseDocSyncService?: CaseDocSyncService;

    Init():void;
    LoadHandlers(): void;
}
