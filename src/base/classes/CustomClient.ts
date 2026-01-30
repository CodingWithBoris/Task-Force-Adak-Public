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
import { loadConfig } from "../../utils/configLoader";
import ConfigApiServer from "../services/ConfigApiServer";
import { applyFeedbackToDiscordStructures } from "../../utils/feedback";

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
  configApiServer?: ConfigApiServer;
  stickyMessages: StickyMessageManager;
  transcripts: TranscriptManager;
  inviteCache: Map<string, Map<string, number>>;
  voiceSessions: Map<string, { channelId: string; joinedAt: number }>;
  
  verificationCodes: Map<string, { code: string; username: string; userId: number; createdAt: number }>;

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
    applyFeedbackToDiscordStructures();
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

  public async Init(): Promise<void> {
    this.LoadHandlers();

    await mongoose
      .connect(this.config.mongoURI)
      .then(() => logger.info("Connected to MongoDB"))
      .catch((err) => logger.error("Failed to connect to MongoDB", err));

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
      this.configApiServer = new ConfigApiServer(this);
      this.configApiServer.start();
    } catch (err) {
      logger.error("Failed to start ConfigApiServer", err);
    }

      this.login(this.config.token)
        .then(() => logger.info("logged in"))
        .catch((err) => logger.error("Failed to login", err))
  }

  private LoadHandlers(): void {
    this.handler.LoadEvents();
    this.handler.LoadCommands();
  }
}
