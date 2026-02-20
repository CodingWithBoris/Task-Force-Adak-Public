/**
 * @file src/base/services/TrainingSyncService.ts
 * @description Provides the training sync service service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import { google, sheets_v4 } from "googleapis";
import path from "path";
import cron from "node-cron";
import CustomClient from "../classes/CustomClient";
import RosterEntryModel from "../schemas/RosterEntry";
import { GuildMember } from "discord.js";
import logger from "../../utils/logger";
import { getTrainingRoles } from "../../utils/trainingRoles";

const DEFAULT_SHEET_NAME = "Training Database";
const DEFAULT_CRON = "0 * * * *";

/**
 * @description Handles letter from index for service orchestration.
 * @param idx - Input idx required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function columnLetterFromIndex(idx: number): string {
  let letter = "";
  while (idx > 0) {
    idx--;
    letter = String.fromCharCode(65 + (idx % 26)) + letter;
    idx = Math.floor(idx / 26);
  }
  return letter;
}

// Force IDs to be stored as text to avoid scientific notation and precision loss.
/**
 * @description Handles text for service orchestration.
 * @param value - Input value required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function sheetText(value?: string | number | null): string {
  if (value === undefined || value === null) return "";
  const text = String(value);
  if (!text) return "";
  return text.startsWith("'") ? text : `'${text}`;
}

export default class TrainingSyncService {
  private sheetsApi: sheets_v4.Sheets;
  private spreadsheetId: string;
  private sheetName: string;

    /**
 * @description Initializes TrainingSyncService with dependencies required for service orchestration.
 * @param client - Input client required to run this routine.
 */
constructor(private client: CustomClient) {
    const keyFile = this.client.config.googleServiceAccountFile ?? "service-account.json";
    const keyPath = path.join(process.cwd(), "data", keyFile);
    const auth = new google.auth.GoogleAuth({
      keyFilename: keyPath,
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });
    this.sheetsApi = google.sheets({ version: "v4", auth });

    this.spreadsheetId = this.client.config.sheetDbId;
    this.sheetName = this.client.config.trainingSheetName ?? DEFAULT_SHEET_NAME;

    this.initialize().catch((err) => logger.error("TrainingSync initialization failed", err));
  }

    /**
 * @description Initializes runtime state for service orchestration.
 * @returns Resolves when the routine has finished.
 */
private async initialize() {
    if (!this.spreadsheetId) {
      logger.warn("[TrainingSync] sheetDbId is missing in config.");
      return;
    }
    await this.ensureSheetExists();
    await this.fullSync();
    const cronExpr = this.client.config.trainingSyncCron ?? DEFAULT_CRON;
    if (!cron.validate(cronExpr)) {
      logger.warn(`[TrainingSync] Invalid cron expression "${cronExpr}" - skipping scheduling.`);
      return;
    }
    cron.schedule(cronExpr, () => this.fullSync().catch((err) =>
      logger.error("TrainingSync full sync failed", err),
    ));
  }

    /**
 * @description Ensures sheet exists for service orchestration.
 * @returns Completes after applying side effects for this routine.
 */
private async ensureSheetExists(): Promise<void> {
    const info = await this.sheetsApi.spreadsheets.get({
      spreadsheetId: this.spreadsheetId,
      fields: "sheets.properties",
    });
    const exists = info.data.sheets?.some(
      (sheet) => sheet.properties?.title === this.sheetName,
    );
    if (exists) return;

    await this.sheetsApi.spreadsheets.batchUpdate({
      spreadsheetId: this.spreadsheetId,
      requestBody: {
        requests: [
          {
            addSheet: {
              properties: { title: this.sheetName },
            },
          },
        ],
      },
    });
  }

    /**
 * @description Handles sync for service orchestration.
 * @returns Completes after applying side effects for this routine.
 */
public async fullSync(): Promise<void> {
    const trainingRoles = getTrainingRoles(this.client.config);
    const trainingNames = Object.keys(trainingRoles);
    const header = ["Nickname", "Discord ID", ...trainingNames];
    const lastCol = columnLetterFromIndex(header.length);

    const guild = await this.client.guilds.fetch(this.client.config.guildId);
    const members = await guild.members.fetch();

    const docs = await RosterEntryModel.find().exec();
    const values: any[][] = [];

    if (!docs.length) {
      await this.sheetsApi.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range: `${this.sheetName}!A1`,
        valueInputOption: "USER_ENTERED",
        requestBody: { values: [header] },
      });
      logger.info("[TrainingSync] No entries to sync");
      return;
    }

    for (const doc of docs) {
      let member: GuildMember | undefined;
      try {
        member = members.get(doc.discordId) ?? (await guild.members.fetch(doc.discordId));
      } catch {
        member = undefined;
      }

      const displayName = member?.displayName ?? doc.displayName ?? "";
      const row: any[] = [displayName, sheetText(doc.discordId)];

      for (const roleId of trainingNames.map((name) => trainingRoles[name])) {
        const hasRole = Boolean(member && roleId && member.roles.cache.has(roleId));
        row.push(hasRole ? "Yes" : "No");
      }

      values.push(row);
    }

    const range = `${this.sheetName}!A2:${lastCol}`;
    await this.sheetsApi.spreadsheets.values.clear({
      spreadsheetId: this.spreadsheetId,
      range,
    });

    await this.sheetsApi.spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId,
      range: `${this.sheetName}!A1`,
      valueInputOption: "USER_ENTERED",
      requestBody: { values: [header, ...values] },
    });

    logger.info(`[TrainingSync] Full sync wrote ${docs.length} entries`);
  }
}
