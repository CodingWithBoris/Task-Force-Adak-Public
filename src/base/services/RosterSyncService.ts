/**
 * @file src/base/services/RosterSyncService.ts
 * @description Provides the roster sync service service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import { google, sheets_v4 } from "googleapis";
import path from "path";
import CustomClient from "../classes/CustomClient";
import RosterEntryModel, { IRosterEntry } from "../schemas/RosterEntry";
import cron from "node-cron";
import { GuildMember } from "discord.js";
import { formatRankForDisplay, normalizePromotionDateMap, storageKeyForRank } from "../../utils/ranks";
import logger from "../../utils/logger";

type PromotionColumn = { label: string; keys: string[] };

const PROMOTION_COLUMNS: PromotionColumn[] = [
  { label: "PVT", keys: ["PVT", "E-1", "E1", "PV1"] },
  { label: "PV2", keys: ["PV2", "E-2", "E2"] },
  { label: "PFC", keys: ["PFC", "E-3", "E3"] },
  { label: "SPC", keys: ["SPC", "E-4", "E4"] },
  { label: "WO1", keys: ["WO1", "WO-1", "W1"] },
  { label: "CW2", keys: ["CW2", "CW-2", "W2"] },
  { label: "CW3", keys: ["CW3", "CW-3", "W3"] },
  { label: "CW4", keys: ["CW4", "CW-4", "W4"] },
  { label: "CW5", keys: ["CW5", "CW-5", "W5"] },
  { label: "O. Cdt.", keys: ["O_Cdt", "O. Cdt", "O. Cdt.", "OCdt"] },
  { label: "CPL", keys: ["CPL"] },
  { label: "SGT", keys: ["SGT"] },
  { label: "SSG", keys: ["SSG"] },
  { label: "SFC", keys: ["SFC"] },
  { label: "MSG", keys: ["MSG"] },
  { label: "2LT", keys: ["2LT"] },
  { label: "LT", keys: ["LT"] },
  { label: "CPT", keys: ["CPT"] },
  { label: "MAJ", keys: ["MAJ"] },
  { label: "LTC", keys: ["LTC"] },
];

const BaseColumns = [
  "Name", "Discord Username", "Discord ID", "Roblox ID", "Company", "Platoon", "Rank", "Role", "Class",
  "Promotion eligibility",
  "Days since last promotion (d)",
  "Promo locked", "Last Event", "Last Seen", "Notes", "Promotion Notes",
];

const RANK_DISPLAY_MAP: Record<string, string> = {
  "E-0": "PIT",
  "E-1": "PVT",
  "E-2": "PV2",
  "E-3": "PFC",
  "E-4": "SPC",
  "E-4A": "SPC",
  "E-4B": "SPC",
  "E-5": "SGT",
  "E-6": "SSG",
  "E-7": "SFC",
  "E-8": "MSG",
  "E-8A": "MSG",
  "E-8B": "1SG",
  "E-9": "SGM",
};

/**
 * @description Handles primary role for service orchestration.
 * @param member - Input member required to run this routine.
 * @param roleOrder - Input role order required to run this routine.
 * @param roleRoles - Input role roles required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function determinePrimaryRole(
  member: GuildMember,
  roleOrder: string[],
  roleRoles: Record<string, string | string[]>
): string {
  for (const roleName of roleOrder) {
    if (roleName === "Member") continue;
    const mapping = roleRoles[roleName];
    if (!mapping) continue;
    const ids = Array.isArray(mapping) ? mapping : [mapping];
    for (const id of ids) {
      if (member.roles.cache.has(id)) {
        return roleName;
      }
    }
  }
  return "Member";
}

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

/**
 * @description Retrieves display rank for service orchestration.
 * @param rank - Input rank required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getDisplayRank(rank: string): string {
  return formatRankForDisplay(RANK_DISPLAY_MAP[rank] ?? rank);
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

/**
 * @description Handles date for column for service orchestration.
 * @param dates - Input dates required to run this routine.
 * @param column - Input column required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function promotionDateForColumn(dates: Map<string, Date>, column: PromotionColumn): Date | undefined {
  for (const key of column.keys) {
    const normalizedKey = storageKeyForRank(key);
    if (normalizedKey && dates.has(normalizedKey)) {
      return dates.get(normalizedKey);
    }
  }
  return undefined;
}

export default class RosterSyncService {
  private sheetsApi: sheets_v4.Sheets;
  private spreadsheetId: string;
  private sheetName: string;
  private idToRow: Map<string, number> = new Map();

    /**
 * @description Initializes RosterSyncService with dependencies required for service orchestration.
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
    this.sheetName = this.client.config.importSheetName;

    this.initialize().catch((err) => logger.error("RosterSync initialization failed", err));
  }

    /**
 * @description Initializes runtime state for service orchestration.
 * @returns Resolves when the routine has finished.
 */
private async initialize() {
    await this.buildRowIndexCache();

    const stream = RosterEntryModel.watch([], { fullDocument: "updateLookup" });
    stream.on("change", async (change) => {
      if (["insert", "update", "replace"].includes(change.operationType)) {
        const raw = change.fullDocument as IRosterEntry;
        const hydrated = new RosterEntryModel(raw);
        await this.upsertRow(hydrated);
      }
    });

    cron.schedule("0 * * * *", () => this.fullSync().catch((err) => logger.error("RosterSync full sync failed", err)));
    await this.fullSync();
  }

    /**
 * @description Builds row index cache for service orchestration.
 * @returns Resolves when the routine has finished.
 */
private async buildRowIndexCache() {
    const range = `${this.sheetName}!C2:C`;
    const resp = await this.sheetsApi.spreadsheets.values.get({
      spreadsheetId: this.spreadsheetId,
      range,
    });
    const rows = resp.data.values || [];
    this.idToRow.clear();
    rows.forEach(([id], i) => {
      const normalized = id ? String(id).trim() : "";
      if (normalized) this.idToRow.set(normalized, i + 2);
    });
    logger.info(`[RosterSync] Cached ${this.idToRow.size} rows.`);
  }

    /**
 * @description Handles row for service orchestration.
 * @param entry - Input entry required to run this routine.
 * @returns Resolves when the routine has finished.
 */
public async upsertRow(entry: IRosterEntry) {
    const isDoc = typeof (entry as any).toObject === "function";

    let primaryRole = entry.role;
    try {
      const guild = await this.client.guilds.fetch(this.client.config.guildId);
      const member = await guild.members.fetch(entry.discordId);
      primaryRole = determinePrimaryRole(
        member,
        this.client.config.roleOrder,
        this.client.config.roleRoles,
      );
      if (primaryRole !== entry.role && isDoc) {
        await RosterEntryModel.findOneAndUpdate(
          { discordId: entry.discordId },
          { role: primaryRole },
        );
      }
    } catch (err) {
      logger.warn(`Could not fetch member ${entry.discordId}`, err);
    }

    const plain = isDoc ? (entry as any).toObject({ virtuals: true }) : entry;
    plain.role = primaryRole;
    const rowValues = this.formatEntry(plain);

    const discordId = String(entry.discordId);
    let rowIndex = this.idToRow.get(discordId);

    if (rowIndex) {
      const lastCol = columnLetterFromIndex(rowValues.length);
      const range = `${this.sheetName}!A${rowIndex}:${lastCol}${rowIndex}`;
      await this.sheetsApi.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range,
        valueInputOption: "USER_ENTERED",
        requestBody: { values: [rowValues] },
      });
    } else {
      const append = await this.sheetsApi.spreadsheets.values.append({
        spreadsheetId: this.spreadsheetId,
        range: this.sheetName,
        valueInputOption: "USER_ENTERED",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: [rowValues] },
      });
      const rng = append.data.updates?.updatedRange;
      const match = rng?.match(/([A-Z]+)(\d+)$/);
      if (match) rowIndex = parseInt(match[2], 10);
    }

    if (rowIndex) {
      this.idToRow.set(discordId, rowIndex);
      logger.info(`[RosterSync] Upserted DiscordID ${discordId} at row ${rowIndex}`);
    }
  }

    /**
 * @description Handles sync for service orchestration.
 * @returns Resolves when the routine has finished.
 */
public async fullSync() {
    const docs = await RosterEntryModel.find().exec();
    const header = [...BaseColumns, ...PROMOTION_COLUMNS.map((c) => c.label)];
    const lastCol = columnLetterFromIndex(header.length);
    await this.clearSheetData(lastCol);
    const values: any[][] = [];

    if (!docs.length) {
      await this.sheetsApi.spreadsheets.values.update({
        spreadsheetId: this.spreadsheetId,
        range: `${this.sheetName}!A1`,
        valueInputOption: "USER_ENTERED",
        requestBody: { values: [header] },
      });
      logger.info("[RosterSync] No entries to sync");
      await this.buildRowIndexCache();
      return;
    }
    for (const doc of docs) {
      let role = doc.role;
      try {
        const guild = await this.client.guilds.fetch(this.client.config.guildId);
        const member = await guild.members.fetch(doc.discordId);
        role = determinePrimaryRole(
          member,
          this.client.config.roleOrder,
          this.client.config.roleRoles,
        );
      } catch {
        // ignore missing members
      }
      const plain = doc.toObject({ virtuals: true });
      plain.role = role;
      values.push(this.formatEntry(plain as any));
    }

    await this.sheetsApi.spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId,
      range: `${this.sheetName}!A1`,
      valueInputOption: "USER_ENTERED",
      requestBody: { values: [header, ...values] },
    });

    logger.info(`[RosterSync] Full sync wrote ${docs.length} entries`);
    await this.buildRowIndexCache();
  }

    /**
 * @description Handles sheet data for service orchestration.
 * @param lastColumn - Input last column required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
private async clearSheetData(lastColumn: string): Promise<void> {
    try {
      const sheetInfo = await this.sheetsApi.spreadsheets.get({
        spreadsheetId: this.spreadsheetId,
        fields: "sheets.properties",
      });
      const sheet = sheetInfo.data.sheets?.find(
        (entry) => entry.properties?.title === this.sheetName
      );
      const rowCount = sheet?.properties?.gridProperties?.rowCount ?? 1000;
      const range = `${this.sheetName}!A2:${lastColumn}${rowCount}`;
      await this.sheetsApi.spreadsheets.values.clear({
        spreadsheetId: this.spreadsheetId,
        range,
      });
    } catch (err) {
      logger.error("[RosterSync] Failed to clear sheet data range", err);
    }
  }

    /**
 * @description Formats entry for service orchestration.
 * @param entry - Input entry required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
private formatEntry(entry: any): any[] {
        /**
 * @description Handles logic for service orchestration.
 * @param d - Input d required to run this routine.
 * @returns Returns the computed result for this routine.
 */
const fmt = (d?: Date) => d?.toISOString().slice(0, 10) || "";
    const displayRank = getDisplayRank(entry.rank);
    const promotionDates = normalizePromotionDateMap(entry.promotionDates as any);
    return [
      entry.displayName,
      entry.discordTag,
      sheetText(entry.discordId),
      sheetText(entry.robloxId ?? ""),
      entry.company,
      entry.platoon,
      displayRank,
      entry.role,
      entry.class,
      entry.promotionEligibility,
      entry.daysSinceLastPromotion.toString(),
      fmt(entry.promoLockedUntil),
      fmt(entry.lastEvent),
      fmt(entry.lastSeen),
      entry.notes || "",
      entry.promotionNotes || "",
      ...PROMOTION_COLUMNS.map((column) => fmt(promotionDateForColumn(promotionDates, column))),
    ];
  }
}
