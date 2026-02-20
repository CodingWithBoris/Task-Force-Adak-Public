/**
 * @file src/base/services/GoogleDocsService.ts
 * @description Provides the google docs service service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import { google, docs_v1, drive_v3 } from "googleapis";
import fs from "fs";
import path from "path";
import CustomClient from "../classes/CustomClient";
import logger from "../../utils/logger";

type DocCreateResult = {
  documentId: string;
  documentUrl: string;
};

export default class GoogleDocsService {
  private docsApi: docs_v1.Docs;
  private driveApi: drive_v3.Drive;

    /**
 * @description Initializes GoogleDocsService with dependencies required for service orchestration.
 * @param client - Input client required to run this routine.
 */
constructor(private client: CustomClient) {
    const auth = this.buildAuthClient();
    this.docsApi = google.docs({ version: "v1", auth });
    this.driveApi = google.drive({ version: "v3", auth });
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
        "https://www.googleapis.com/auth/documents",
        "https://www.googleapis.com/auth/drive",
      ],
    });
  }

    /**
 * @description Creates case document for service orchestration.
 * @param title - Input title required to create the required output.
 * @param folderId - Input folder id required to create the required output.
 * @param templateOverride - Input template override required to create the required output.
 * @returns Resolves when the routine has finished.
 */
public async createCaseDocument(
    title: string,
    folderId?: string | null,
    templateOverride?: string | null,
  ): Promise<DocCreateResult> {
    const templateId = templateOverride ?? this.client.config.caseSystem?.docTemplateId;
    const targetFolderId = folderId ?? this.client.config.caseSystem?.docFolderId;
    const supportsAllDrives = Boolean(this.client.config.caseSystem?.supportsAllDrives);
    return this.createDocumentWithTemplate(title, templateId, targetFolderId, supportsAllDrives);
  }

    /**
 * @description Creates lore theater document for service orchestration.
 * @param title - Input title required to create the required output.
 * @param folderId - Input folder id required to create the required output.
 * @param templateOverride - Input template override required to create the required output.
 * @returns Resolves when the routine has finished.
 */
public async createLoreTheaterDocument(
    title: string,
    folderId?: string | null,
    templateOverride?: string | null,
  ): Promise<DocCreateResult> {
    const config = this.client.config.loreTheaterSystem;
    const templateId = templateOverride ?? config?.docTemplateId;
    const targetFolderId = folderId ?? config?.docFolderId;
    const supportsAllDrives = Boolean(
      config?.supportsAllDrives ?? this.client.config.caseSystem?.supportsAllDrives,
    );
    return this.createDocumentWithTemplate(title, templateId, targetFolderId, supportsAllDrives);
  }

    /**
 * @description Handles drive query value for service orchestration.
 * @param value - Input value required to run this routine.
 * @returns Returns the computed result for this routine.
 */
private escapeDriveQueryValue(value: string): string {
    return value.replace(/'/g, "\\'");
  }

    /**
 * @description Ensures child folder for service orchestration.
 * @param parentId - Input parent id required to enforce required conditions.
 * @param name - Input name required to enforce required conditions.
 * @param supportsAllDrives - Input supports all drives required to enforce required conditions.
 * @returns Resolves when the routine has finished.
 */
public async ensureChildFolder(
    parentId: string,
    name: string,
    supportsAllDrives = false,
  ): Promise<string> {
    const escapedName = this.escapeDriveQueryValue(name);
    const list = await this.driveApi.files.list({
      q: `'${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and name='${escapedName}' and trashed=false`,
      fields: "files(id,name)",
      supportsAllDrives,
      includeItemsFromAllDrives: supportsAllDrives,
    });

    const existing = list.data.files?.[0]?.id;
    if (existing) return existing;

    const created = await this.driveApi.files.create({
      supportsAllDrives,
      requestBody: {
        name,
        mimeType: "application/vnd.google-apps.folder",
        parents: [parentId],
      },
      fields: "id",
    });

    const folderId = created.data.id;
    if (!folderId) {
      throw new Error("Google Drive folder creation failed");
    }
    return folderId;
  }

    /**
 * @description Creates document with template for service orchestration.
 * @param title - Input title required to create the required output.
 * @param templateId - Input template id required to create the required output.
 * @param targetFolderId - Input target folder id required to create the required output.
 * @param supportsAllDrives - Input supports all drives required to create the required output.
 * @returns Resolves when the routine has finished.
 */
private async createDocumentWithTemplate(
    title: string,
    templateId?: string | null,
    targetFolderId?: string | null,
    supportsAllDrives = false,
  ): Promise<DocCreateResult> {
    if (templateId) {
      const requestBody: drive_v3.Schema$File = { name: title };
      if (targetFolderId) {
        requestBody.parents = [targetFolderId];
      }
      const copied = await this.driveApi.files.copy({
        fileId: templateId,
        supportsAllDrives,
        requestBody,
      });
      const documentId = copied.data.id;
      if (!documentId) {
        throw new Error("Google Docs template copy failed");
      }
      if (targetFolderId) {
        await this.driveApi.files.update({
          fileId: documentId,
          addParents: targetFolderId,
          supportsAllDrives,
        });
      }
      return {
        documentId,
        documentUrl: `https://docs.google.com/document/d/${documentId}/edit`,
      };
    }

    let documentId: string | undefined;

    if (targetFolderId) {
      const created = await this.driveApi.files.create({
        supportsAllDrives,
        requestBody: {
          name: title,
          mimeType: "application/vnd.google-apps.document",
          parents: [targetFolderId],
        },
        fields: "id",
      });
      documentId = created.data.id ?? undefined;
    } else {
      const created = await this.docsApi.documents.create({
        requestBody: { title },
      });
      documentId = created.data.documentId ?? undefined;
    }

    if (!documentId) {
      throw new Error("Google Docs creation failed");
    }
    return {
      documentId,
      documentUrl: `https://docs.google.com/document/d/${documentId}/edit`,
    };
  }

    /**
 * @description Adds editors for service orchestration.
 * @param documentId - Input document id required to add new entries.
 * @param emails - Input emails required to add new entries.
 * @returns Completes after applying side effects for this routine.
 */
public async addEditors(documentId: string, emails: string[]): Promise<void> {
    const supportsAllDrives = Boolean(this.client.config.caseSystem?.supportsAllDrives);
    const unique = [...new Set(emails.filter(Boolean))];
    if (!unique.length) return;

    for (const email of unique) {
      try {
        await this.driveApi.permissions.create({
          fileId: documentId,
          supportsAllDrives,
          requestBody: {
            type: "user",
            role: "writer",
            emailAddress: email,
          },
          sendNotificationEmail: false,
        });
      } catch (err) {
        logger.warn(`[GoogleDocs] Failed to add editor ${email} to ${documentId}`, err);
      }
    }
  }

    /**
 * @description Handles placeholders for service orchestration.
 * @param documentId - Input document id required to run this routine.
 * @param replacements - Input replacements required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
public async replacePlaceholders(
    documentId: string,
    replacements: Record<string, string>,
  ): Promise<void> {
    const requests = Object.entries(replacements)
      .filter(([, value]) => value !== undefined && value !== null)
      .filter(([, value]) => String(value).trim().length > 0)
      .map(([key, value]) => ({
        replaceAllText: {
          containsText: {
            text: key,
            matchCase: true,
          },
          replaceText: value ?? "",
        },
      }));

    if (!requests.length) return;

    await this.docsApi.documents.batchUpdate({
      documentId,
      requestBody: { requests },
    });
  }

    /**
 * @description Handles marker index for service orchestration.
 * @param doc - Input doc required to run this routine.
 * @param marker - Input marker required to run this routine.
 * @param minIndex - Input min index required to run this routine.
 * @returns Returns the computed result for this routine.
 */
private findMarkerIndex(
    doc: docs_v1.Schema$Document,
    marker: string,
    minIndex = -1,
  ): number | null {
    const content = doc.body?.content ?? [];
    const queue: docs_v1.Schema$StructuralElement[] = [...content];

    while (queue.length) {
      const element = queue.shift();
      if (!element) continue;

      if (element.paragraph?.elements?.length) {
        const paragraphText = element.paragraph.elements
          .map((pe) => pe.textRun?.content ?? "")
          .join("");
        if (paragraphText) {
          let idx = paragraphText.indexOf(marker);
          while (idx >= 0) {
            const baseIndex =
              element.startIndex ??
              element.paragraph.elements.find(
                (pe) => pe.startIndex !== undefined && pe.startIndex !== null,
              )?.startIndex;
            if (baseIndex !== undefined && baseIndex !== null) {
              const absolute = baseIndex + idx;
              if (absolute >= minIndex) return absolute;
            }
            idx = paragraphText.indexOf(marker, idx + marker.length);
          }
        }
      }

      if (element.table?.tableRows?.length) {
        for (const row of element.table.tableRows) {
          for (const cell of row.tableCells ?? []) {
            if (cell.content?.length) {
              queue.push(...cell.content);
            }
          }
        }
      }

      if (element.tableOfContents?.content?.length) {
        queue.push(...element.tableOfContents.content);
      }
    }

    return null;
  }

    /**
 * @description Handles between markers for service orchestration.
 * @param documentId - Input document id required to run this routine.
 * @param startMarker - Input start marker required to run this routine.
 * @param endMarker - Input end marker required to run this routine.
 * @param lines - Input lines required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
public async replaceBetweenMarkers(
    documentId: string,
    startMarker: string,
    endMarker: string,
    lines: string[],
  ): Promise<void> {
    const doc = await this.docsApi.documents.get({ documentId });
    const startIndex = this.findMarkerIndex(doc.data, startMarker);
    const endIndex = this.findMarkerIndex(
      doc.data,
      endMarker,
      startIndex === null ? -1 : startIndex + startMarker.length,
    );
    if (startIndex === null || endIndex === null) {
      logger.warn(`[GoogleDocs] Marker not found: ${startMarker} / ${endMarker}`);
      return;
    }
    const insertAt = startIndex + startMarker.length;
    if (endIndex <= insertAt) return;

    const content = lines.join("\n");
    const insertText = content.length ? `\n${content}\n` : "\n";

    const textStyle: docs_v1.Schema$TextStyle = {
      fontSize: { magnitude: 10, unit: "PT" },
      foregroundColor: {
        color: { rgbColor: { red: 0.2901960784, green: 0.2901960784, blue: 0.2901960784 } },
      },
    };

    await this.docsApi.documents.batchUpdate({
      documentId,
      requestBody: {
        requests: [
          {
            deleteContentRange: {
              range: { startIndex: insertAt, endIndex },
            },
          },
          {
            insertText: {
              location: { index: insertAt },
              text: insertText,
            },
          },
          {
            updateTextStyle: {
              range: {
                startIndex: insertAt,
                endIndex: insertAt + insertText.length,
              },
              textStyle,
              fields: "fontSize,foregroundColor",
            },
          },
        ],
      },
    });
  }

    /**
 * @description Fetches document text for service orchestration.
 * @param documentId - Input document id required to fetch required data.
 * @returns Resolves when the routine has finished.
 */
public async fetchDocumentText(documentId: string): Promise<string> {
    const doc = await this.docsApi.documents.get({ documentId });
    const content = doc.data.body?.content ?? [];
    const parts: string[] = [];

    for (const element of content) {
      const paragraph = element.paragraph;
      if (!paragraph?.elements) continue;
      for (const pe of paragraph.elements) {
        const text = pe.textRun?.content;
        if (text) parts.push(text);
      }
    }

    return parts.join("");
  }

    /**
 * @description Retrieves last editor for service orchestration.
 * @param documentId - Input document id required to retrieve the required data.
 * @returns Resolves when the routine has finished.
 */
public async getLastEditor(documentId: string): Promise<{
    email?: string;
    modifiedTime?: string;
  }> {
    try {
      const supportsAllDrives = Boolean(this.client.config.caseSystem?.supportsAllDrives);
      const file = await this.driveApi.files.get({
        fileId: documentId,
        supportsAllDrives,
        fields: "modifiedTime,lastModifyingUser(emailAddress)",
      });
      return {
        email: file.data.lastModifyingUser?.emailAddress ?? undefined,
        modifiedTime: file.data.modifiedTime ?? undefined,
      };
    } catch (err) {
      logger.warn(`[GoogleDocs] Failed to fetch last editor for ${documentId}`, err);
      return {};
    }
  }
}
