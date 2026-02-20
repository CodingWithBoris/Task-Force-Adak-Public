/**
 * @file src/base/services/DepartmentSyncService.ts
 * @description Provides the department sync service service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import { google, sheets_v4 } from "googleapis";
import path from "path";
import cron from "node-cron";
import CustomClient from "../classes/CustomClient";
import DepartmentMemberModel, { IDepartmentMember } from "../schemas/DepartmentMember";
import logger from "../../utils/logger";
import { formatDepartmentRank, normalizeDepartmentRank } from "../../utils/departmentConfig";
import { stripPrefix } from "../../utils/eid/eidCore";

type ColumnDef = {
  label: string;
  department: string;
  subDepartment?: string;
};

const BASE_COLUMNS = ["Username", "Display Name", "Discord ID"];
const DEPARTMENT_ORDER = [
  "Department of Entertainment",
  "Department of Training",
  "Department of Investigation",
  "Department of Real-time Game Editor",
];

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
 * @description Handles sheet text for service orchestration.
 * @param value - Input value required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function cleanSheetText(value?: string | null): string {
  if (!value) return "";
  const text = String(value).trim();
  return text.startsWith("'") ? text.slice(1) : text;
}

/**
 * @description Handles label for service orchestration.
 * @param input - Input input required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function normalizeLabel(input?: string | null): string {
  if (!input) return "";
  return input.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * @description Resolves key for service orchestration.
 * @param map - Input map required to resolve runtime values.
 * @param label - Input label required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
function resolveKey<T>(map: Record<string, T>, label: string): string | null {
  const target = normalizeLabel(label);
  if (!target) return null;
  for (const key of Object.keys(map)) {
    if (normalizeLabel(key) === target) return key;
  }
  return null;
}

/**
 * @description Handles postfix for service orchestration.
 * @param name - Input name required to run this routine.
 * @param postfixValues - Input postfix values required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function stripPostfix(name: string, postfixValues: string[]): string {
  for (const postfix of postfixValues) {
    const escaped = postfix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\s*\\|\\s*${escaped}\\s*$`);
    if (regex.test(name)) return name.replace(regex, "");
  }
  return name;
}

export default class DepartmentSyncService {
  private sheetsApi: sheets_v4.Sheets;
  private spreadsheetId: string;
  private sheetName: string;
  private keyToRow: Map<string, number> = new Map();
  private columnPlan: ColumnDef[] = [];

    /**
 * @description Initializes DepartmentSyncService with dependencies required for service orchestration.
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
    this.sheetName = (this.client.config.departmentSheetName ?? "department database").trim();
    this.columnPlan = this.buildColumnPlan();

    this.initialize().catch((err) => logger.error("DepartmentSync initialization failed", err));
  }

    /**
 * @description Initializes runtime state for service orchestration.
 * @returns Completes after applying side effects for this routine.
 */
private async initialize(): Promise<void> {
    await this.ensureSheetExists();
    await this.buildRowIndexCache();

    const stream = DepartmentMemberModel.watch([], { fullDocument: "updateLookup" });
    stream.on("change", async (change) => {
      if (["insert", "update", "replace"].includes(change.operationType)) {
        const raw = change.fullDocument as IDepartmentMember;
        await this.upsertMemberRow(raw.discordId);
      }

      if (change.operationType === "delete") {
        await this.fullSync();
      }
    });

    cron.schedule("0 * * * *", () => {
      this.fullSync().catch((err) => logger.error("DepartmentSync full sync failed", err));
    });

    await this.fullSync();
  }

    /**
 * @description Ensures sheet exists for service orchestration.
 * @returns Completes after applying side effects for this routine.
 */
private async ensureSheetExists(): Promise<void> {
    const sheetInfo = await this.sheetsApi.spreadsheets.get({
      spreadsheetId: this.spreadsheetId,
      fields: "sheets.properties",
    });
    const exists = sheetInfo.data.sheets?.some(
      (entry) => entry.properties?.title === this.sheetName,
    );
    if (exists) return;

    try {
      await this.sheetsApi.spreadsheets.batchUpdate({
        spreadsheetId: this.spreadsheetId,
        requestBody: {
          requests: [{ addSheet: { properties: { title: this.sheetName } } }],
        },
      });
    } catch (err: any) {
      const message = String(err?.message ?? "");
      if (message.includes("already exists")) {
        logger.info(`[DepartmentSync] Sheet already exists: ${this.sheetName}`);
        return;
      }
      throw err;
    }
  }

    /**
 * @description Builds row index cache for service orchestration.
 * @returns Completes after applying side effects for this routine.
 */
private async buildRowIndexCache(): Promise<void> {
    const range = `${this.sheetName}!C2:C`;
    const resp = await this.sheetsApi.spreadsheets.values.get({
      spreadsheetId: this.spreadsheetId,
      range,
    });
    const rows = resp.data.values || [];
    this.keyToRow.clear();
    rows.forEach((row, i) => {
      const discordId = cleanSheetText(row[0] ?? "");
      if (!discordId) return;
      this.keyToRow.set(discordId, i + 2);
    });
    logger.info(`[DepartmentSync] Cached ${this.keyToRow.size} rows.`);
  }

    /**
 * @description Handles member row for service orchestration.
 * @param discordId - Input discord id required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
private async upsertMemberRow(discordId: string): Promise<void> {
    const entries = await DepartmentMemberModel.find({ discordId }).exec();
    if (!entries.length) return;
    const rowValues = this.formatMemberRow(entries);
    let rowIndex = this.keyToRow.get(discordId);
    const lastCol = columnLetterFromIndex(rowValues.length);

    if (rowIndex) {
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
      this.keyToRow.set(discordId, rowIndex);
      logger.info(`[DepartmentSync] Upserted ${discordId} at row ${rowIndex}`);
    }
  }

    /**
 * @description Handles sync for service orchestration.
 * @returns Completes after applying side effects for this routine.
 */
public async fullSync(): Promise<void> {
    const docs = await DepartmentMemberModel.find().exec();
    const header = [...BASE_COLUMNS, ...this.columnPlan.map((column) => column.label)];
    const lastCol = columnLetterFromIndex(header.length);
    await this.clearSheetData(lastCol);

    const grouped = new Map<string, IDepartmentMember[]>();
    for (const doc of docs) {
      const list = grouped.get(doc.discordId) ?? [];
      list.push(doc);
      grouped.set(doc.discordId, list);
    }

    const rows: Array<{ tag: string; row: any[] }> = [];
    for (const list of grouped.values()) {
      const row = this.formatMemberRow(list);
      const tag = String(list[0]?.discordTag ?? "");
      rows.push({ tag, row });
    }

    rows.sort((a, b) => a.tag.localeCompare(b.tag));
    const values = rows.map((item) => item.row);
    await this.sheetsApi.spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId,
      range: `${this.sheetName}!A1`,
      valueInputOption: "USER_ENTERED",
      requestBody: { values: [header, ...values] },
    });

    logger.info(`[DepartmentSync] Full sync wrote ${rows.length} rows.`);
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
        (entry) => entry.properties?.title === this.sheetName,
      );
      const rowCount = sheet?.properties?.gridProperties?.rowCount ?? 1000;
      const range = `${this.sheetName}!A2:${lastColumn}${rowCount}`;
      await this.sheetsApi.spreadsheets.values.clear({
        spreadsheetId: this.spreadsheetId,
        range,
      });
    } catch (err) {
      logger.error("[DepartmentSync] Failed to clear sheet data range", err);
    }
  }

    /**
 * @description Builds column plan for service orchestration.
 * @returns Returns the computed result for this routine.
 */
private buildColumnPlan(): ColumnDef[] {
    const plan: ColumnDef[] = [];
    const subDepartments = (this.client.config.subDepartments ?? {}) as Record<string, Record<string, string>>;

    for (const deptLabel of DEPARTMENT_ORDER) {
      const deptKey = resolveKey(this.client.config.departments ?? {}, deptLabel);
      const resolvedDept = deptKey ?? deptLabel;
      plan.push({ label: resolvedDept, department: resolvedDept });

      const subKey = resolveKey(subDepartments, deptLabel) ?? resolveKey(subDepartments, resolvedDept);
      const subMap = subKey ? subDepartments[subKey] : undefined;
      if (!subMap) continue;
      for (const subLabel of Object.keys(subMap)) {
        plan.push({ label: subLabel, department: resolvedDept, subDepartment: subLabel });
      }
    }

    return plan;
  }

    /**
 * @description Handles display name for service orchestration.
 * @param name - Input name required to run this routine.
 * @returns Returns the computed result for this routine.
 */
private cleanDisplayName(name: string): string {
    const postfixValues = Object.values(this.client.config.alliedFactionPostfixes ?? {}).map((value) =>
      String(value ?? "").trim()
    );
    const withoutPrefix = stripPrefix(name);
    const withoutPostfix = stripPostfix(withoutPrefix, postfixValues).trim();
    return withoutPostfix || name;
  }

    /**
 * @description Formats member row for service orchestration.
 * @param entries - Input entries required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
private formatMemberRow(entries: IDepartmentMember[]): any[] {
    const sorted = [...entries].sort((a, b) => {
      const aTime = a.updatedAt?.getTime?.() ?? a.createdAt?.getTime?.() ?? 0;
      const bTime = b.updatedAt?.getTime?.() ?? b.createdAt?.getTime?.() ?? 0;
      return bTime - aTime;
    });
    const base = sorted[0];
    const discordTag = base.discordTag;
    const displayName = this.cleanDisplayName(base.displayName);
    const discordId = base.discordId;

    const values = new Map<string, string>();
    for (const entry of entries) {
      const normalizedRank = normalizeDepartmentRank(entry.rank) ?? entry.rank;
      const rankLabel =
        typeof normalizedRank === "string" && normalizedRank.length > 0
          ? formatDepartmentRank(normalizedRank as any)
          : entry.rank;

      if (entry.subDepartment) {
        const column = this.columnPlan.find(
          (col) =>
            normalizeLabel(col.department) === normalizeLabel(entry.department) &&
            normalizeLabel(col.subDepartment ?? "") === normalizeLabel(entry.subDepartment ?? "")
        );
        if (column) {
          values.set(column.label, rankLabel);
        }
      } else {
        const column = this.columnPlan.find(
          (col) =>
            normalizeLabel(col.department) === normalizeLabel(entry.department) &&
            !col.subDepartment
        );
        if (column) {
          values.set(column.label, rankLabel);
        }
      }
    }

    const row = [
      discordTag,
      displayName,
      sheetText(discordId),
      ...this.columnPlan.map((column) => values.get(column.label) ?? ""),
    ];

    return row;
  }
}
