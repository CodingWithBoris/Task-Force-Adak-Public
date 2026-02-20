/**
 * @file src/base/classes/CustomClient.ts
 * @description Defines the custom client base class used to encapsulate reusable architecture behavior across TF-A commands and events.
 */
import { Client, Collection, GatewayIntentBits } from "discord.js";
import IConfig from "../interfaces/IConfig";
import Handler from "./Handler";
import Command from "./Command";
import SubCommand from "./SubCommand";
import mongoose from "mongoose";
import RosterSyncService from "../services/RosterSyncService";
import EventQuotaService from "../services/EventQuotaService";
import StickyMessageManager from "../../utils/stickyMessage";
import { TranscriptManager } from "../services/TranscriptManager";
import logger from "../../utils/logger";
import GuildBackupService from "../services/GuildBackupService";
import DepartmentSyncService from "../services/DepartmentSyncService";
import CaseDocSyncService from "../services/CaseDocSyncService";
import FormAutoGradeService from "../services/FormAutoGradeService";
import TrainingSyncService from "../services/TrainingSyncService";
import EventAttendanceReminderService from "../services/EventAttendanceReminderService";
import { loadConfig } from "../../utils/configLoader";
import ConfigApiServer from "../services/ConfigApiServer";

export default class CustomClient extends Client {
  handler: Handler;
  config: IConfig;
  commands: Collection<string, Command>;
  subCommands: Collection<string, SubCommand>;
  cooldowns: Collection<string, Collection<string, number>>;
  developerMode: boolean;
  rosterSyncService?: RosterSyncService;
  departmentSyncService?: DepartmentSyncService;
  eventQuotaService?: EventQuotaService;
  guildBackupService?: GuildBackupService;
  caseDocSyncService?: CaseDocSyncService;
  formAutoGradeService?: FormAutoGradeService;
  trainingSyncService?: TrainingSyncService;
  eventAttendanceReminderService?: EventAttendanceReminderService;
  configApiServer?: ConfigApiServer;
  stickyMessages: StickyMessageManager;
  transcripts: TranscriptManager;
  inviteCache: Map<string, Map<string, number>>;
  voiceSessions: Map<string, { channelId: string; joinedAt: number }>;
  
  verificationCodes: Map<string, { code: string; username: string; userId: number; createdAt: number }>;

    /**
 * @description Initializes CustomClient with dependencies required for module execution.
 */
constructor() {
    super({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildPresences,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates
      ],
    });

    this.config = loadConfig();
    this.handler = new Handler(this);
    this.commands = new Collection();
    this.subCommands = new Collection();
    this.cooldowns = new Collection();
    this.developerMode = process.argv.includes("development");
    this.verificationCodes = new Map();
    this.stickyMessages = new StickyMessageManager(this);
    this.transcripts = new TranscriptManager(this);
    this.inviteCache = new Map();
    this.voiceSessions = new Map();
  }

    /**
 * @description Connects database for module execution.
 * @returns Completes after applying side effects for this routine.
 */
private async connectDatabase(): Promise<void> {
    const maxRetries = 3;
    let retries = 0;

    while (retries < maxRetries) {
      try {
        await mongoose.connect(this.config.mongoURI, {
          serverSelectionTimeoutMS: 5000,
          socketTimeoutMS: 45000,
        });
        logger.info("[DB] Connected to MongoDB successfully");
        return;
      } catch (err) {
        retries += 1;
        logger.error(`[DB] Connection attempt ${retries} failed`, err);

        if (retries >= maxRetries) {
          logger.error("[DB] Max retries reached. Exiting...");
          process.exit(1);
        }

        await new Promise((resolve) => setTimeout(resolve, 2000 * retries));
      }
    }
  }

    /**
 * @description Initializes runtime state for module execution.
 * @returns Completes after applying side effects for this routine.
 */
public async Init(): Promise<void> {
    await this.LoadHandlers();

    await this.connectDatabase();

    try {
      this.rosterSyncService = new RosterSyncService(this);
    } catch (err) {
      logger.error("Failed to start RosterSyncService", err);
    }

    try {
      this.departmentSyncService = new DepartmentSyncService(this);
    } catch (err) {
      logger.error("Failed to start DepartmentSyncService", err);
    }

    try {
      this.eventQuotaService = new EventQuotaService(this);
    } catch (err) {
      logger.error("Failed to start EventQuotaService", err);
    }

    try {
      this.guildBackupService = new GuildBackupService(this);
    } catch (err) {
      logger.error("Failed to start GuildBackupService", err);
    }

    try {
      this.caseDocSyncService = new CaseDocSyncService(this);
    } catch (err) {
      logger.error("Failed to start CaseDocSyncService", err);
    }

    try {
      this.formAutoGradeService = new FormAutoGradeService(this);
    } catch (err) {
      logger.error("Failed to start FormAutoGradeService", err);
    }

    try {
      this.trainingSyncService = new TrainingSyncService(this);
    } catch (err) {
      logger.error("Failed to start TrainingSyncService", err);
    }

    try {
      this.eventAttendanceReminderService = new EventAttendanceReminderService(this);
    } catch (err) {
      logger.error("Failed to start EventAttendanceReminderService", err);
    }

    try {
      this.configApiServer = new ConfigApiServer(this);
      this.configApiServer.start();
    } catch (err) {
      logger.error("Failed to start ConfigApiServer", err);
    }

      this.login(this.config.token)
        .then(() => logger.info("logged in"))
        .catch((err) => logger.error("Failed to login", err))
  }

    /**
 * @description Loads handlers for module execution.
 * @returns Completes after applying side effects for this routine.
 */
private async LoadHandlers(): Promise<void> {
    await Promise.all([
      this.handler.LoadEvents(),
      this.handler.LoadCommands(),
    ]);
  }
}
