/**
 * @file src/base/services/GoogleFormsService.ts
 * @description Provides the google forms service service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import fs from "fs";
import path from "path";
import { google, forms_v1, sheets_v4 } from "googleapis";
import CustomClient from "../classes/CustomClient";

export default class GoogleFormsService {
  private formsApi: forms_v1.Forms;
  private sheetsApi: sheets_v4.Sheets;

    /**
 * @description Initializes GoogleFormsService with dependencies required for service orchestration.
 * @param client - Input client required to run this routine.
 */
constructor(private client: CustomClient) {
    const auth = this.buildAuthClient();
    this.formsApi = google.forms({ version: "v1", auth });
    this.sheetsApi = google.sheets({ version: "v4", auth });
  }

    /**
 * @description Builds auth client for service orchestration.
 * @returns Returns the computed result for this routine.
 */
private buildAuthClient() {
    const oauth = this.client.config.googleOAuth;
    if (oauth?.clientFile && oauth?.refreshToken) {
      const oauthPath = path.join(process.cwd(), "data", oauth.clientFile);
      const raw = JSON.parse(fs.readFileSync(oauthPath, "utf8"));
      const creds = raw.installed ?? raw.web ?? raw;
      const redirectUri =
        Array.isArray(creds.redirect_uris) && creds.redirect_uris.length
          ? creds.redirect_uris[0]
          : "http://localhost";

      const oauth2 = new google.auth.OAuth2(
        creds.client_id,
        creds.client_secret,
        redirectUri,
      );
      oauth2.setCredentials({ refresh_token: oauth.refreshToken });
      return oauth2;
    }

    const keyFile =
      this.client.config.googleServiceAccountFile ?? "service-account.json";
    const keyPath = path.join(process.cwd(), "data", keyFile);
    return new google.auth.GoogleAuth({
      keyFilename: keyPath,
      scopes: [
        "https://www.googleapis.com/auth/forms.responses.readonly",
        "https://www.googleapis.com/auth/forms.body.readonly",
        "https://www.googleapis.com/auth/spreadsheets.readonly",
      ],
    });
  }

    /**
 * @description Retrieves form for service orchestration.
 * @param formId - Input form id required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
public async getForm(formId: string) {
    return this.formsApi.forms.get({ formId });
  }

    /**
 * @description Retrieves linked sheet id for service orchestration.
 * @param formId - Input form id required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
public async getLinkedSheetId(formId: string): Promise<string | undefined> {
    const form = await this.getForm(formId);
    return form.data.linkedSheetId ?? undefined;
  }

    /**
 * @description Retrieves sheet name for service orchestration.
 * @param spreadsheetId - Input spreadsheet id required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
public async getSheetName(
    spreadsheetId: string,
  ): Promise<string | undefined> {
    const meta = await this.sheetsApi.spreadsheets.get({
      spreadsheetId,
      fields: "sheets.properties",
    });
    const sheets = meta.data.sheets ?? [];
    return sheets[0]?.properties?.title ?? undefined;
  }

    /**
 * @description Retrieves header row for service orchestration.
 * @param spreadsheetId - Input spreadsheet id required to retrieve the required data.
 * @param sheetName - Input sheet name required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
public async getHeaderRow(
    spreadsheetId: string,
    sheetName: string,
  ): Promise<string[]> {
    const range = `${this.wrapSheetName(sheetName)}!A1:ZZ1`;
    const res = await this.sheetsApi.spreadsheets.values.get({
      spreadsheetId,
      range,
    });
    const values = res.data.values ?? [];
    return (values[0] ?? []).map((val) => String(val));
  }

    /**
 * @description Retrieves rows for service orchestration.
 * @param spreadsheetId - Input spreadsheet id required to retrieve the required data.
 * @param sheetName - Input sheet name required to retrieve the required data.
 * @param startRow - Input start row required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
public async getRows(
    spreadsheetId: string,
    sheetName: string,
    startRow: number,
  ): Promise<string[][]> {
    const range = `${this.wrapSheetName(sheetName)}!A${startRow}:ZZ`;
    const res = await this.sheetsApi.spreadsheets.values.get({
      spreadsheetId,
      range,
    });
    return (res.data.values ?? []).map((row) => row.map((val) => String(val)));
  }

    /**
 * @description Handles sheet name for service orchestration.
 * @param name - Input name required to run this routine.
 * @returns Returns the computed result for this routine.
 */
private wrapSheetName(name: string): string {
    if (name.includes(" ") || name.includes("'")) {
      return `'${name.replace(/'/g, "''")}'`;
    }
    return name;
  }
}
