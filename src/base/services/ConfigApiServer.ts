/**
 * @file src/base/services/ConfigApiServer.ts
 * @description Provides the config api server service, orchestrating shared workflows, background tasks, and integration logic across TF-A systems.
 */
import http, { IncomingMessage, ServerResponse } from "http";
import { URL } from "url";
import fs from "fs";
import path from "path";
import CustomClient from "../classes/CustomClient";
import logger from "../../utils/logger";

interface ConfigSectionPayload {
  name: string;
  json: string;
}

export default class ConfigApiServer {
  private server?: http.Server;
  private readonly client: CustomClient;
  private readonly apiKey: string;
  private readonly port: number;

    /**
 * @description Initializes ConfigApiServer with dependencies required for service orchestration.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    this.client = client;
    this.apiKey = process.env.CONFIG_API_KEY ?? "";
    this.port = Number(process.env.CONFIG_API_PORT ?? "4455");
  }

    /**
 * @description Starts the workflow for service orchestration.
 * @returns Completes after applying side effects for this routine.
 */
public start(): void {
    if (!this.apiKey) {
      logger.warn("[ConfigAPI] CONFIG_API_KEY missing. API server not started.");
      return;
    }

    this.server = http.createServer((req, res) => {
      this.handleRequest(req, res).catch((err) => {
        logger.error("[ConfigAPI] Unhandled error", err);
        this.send(res, 500, { error: "Internal error" });
      });
    });

    this.server.listen(this.port, "0.0.0.0", () => {
      logger.info(`[ConfigAPI] Listening on ${this.port}`);
    });
  }

    /**
 * @description Handles request for service orchestration.
 * @param req - Input req required to handle this routine.
 * @param res - Input res required to handle this routine.
 * @returns Completes after applying side effects for this routine.
 */
private async handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

    if (!this.authorize(req)) {
      this.send(res, 401, { error: "Unauthorized" });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/health") {
      this.send(res, 200, { ok: true, ready: this.client.isReady() });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/discord/roles") {
      if (!this.client.isReady()) {
        this.send(res, 503, { error: "Discord not ready" });
        return;
      }
      const guild = this.client.guilds.cache.get(this.client.config.guildId);
      if (!guild) {
        this.send(res, 404, { error: "Guild not found" });
        return;
      }
      const roles = guild.roles.cache
        .sort((a, b) => a.position - b.position)
        .map((role) => ({ id: role.id, name: role.name }));
      this.send(res, 200, roles);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/discord/channels") {
      if (!this.client.isReady()) {
        this.send(res, 503, { error: "Discord not ready" });
        return;
      }
      const guild = this.client.guilds.cache.get(this.client.config.guildId);
      if (!guild) {
        this.send(res, 404, { error: "Guild not found" });
        return;
      }
      const channels = guild.channels.cache
        .sort((a, b) => {
          const aPos = (a as { rawPosition?: number }).rawPosition ?? 0;
          const bPos = (b as { rawPosition?: number }).rawPosition ?? 0;
          return aPos - bPos;
        })
        .map((channel) => ({ id: channel.id, name: channel.name, type: String(channel.type) }));
      this.send(res, 200, channels);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/config/sections") {
      const sections = this.readAllSections();
      this.send(res, 200, sections);
      return;
    }

    if (req.method === "GET" && url.pathname.startsWith("/api/config/section/")) {
      const name = decodeURIComponent(url.pathname.replace("/api/config/section/", ""));
      const section = this.readSection(name);
      if (!section) {
        this.send(res, 404, { error: "Section not found" });
        return;
      }
      this.send(res, 200, section);
      return;
    }

    if (req.method === "PUT" && url.pathname.startsWith("/api/config/section/")) {
      const name = decodeURIComponent(url.pathname.replace("/api/config/section/", ""));
      const body = await this.readJsonBody(req);
      const payload = body as { json?: string };
      const jsonText = typeof payload?.json === "string" ? payload.json : JSON.stringify(body);

      try {
        const parsed = JSON.parse(jsonText);
        this.writeSection(name, parsed);
        this.send(res, 200, { ok: true });
      } catch (err) {
        this.send(res, 400, { error: "Invalid JSON" });
      }
      return;
    }

    this.send(res, 404, { error: "Not found" });
  }

    /**
 * @description Handles logic for service orchestration.
 * @param req - Input req required to run this routine.
 * @returns True when the check passes; otherwise false.
 */
private authorize(req: IncomingMessage): boolean {
    const headerKey = (req.headers["x-api-key"] as string | undefined) ?? "";
    const authHeader = (req.headers.authorization ?? "") as string;
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    const key = headerKey || bearer;
    return key === this.apiKey;
  }

    /**
 * @description Sends logic for service orchestration.
 * @param res - Input res required to send outgoing data.
 * @param status - Input status required to send outgoing data.
 * @param payload - Input payload required to send outgoing data.
 * @returns Completes after applying side effects for this routine.
 */
private send(res: ServerResponse, status: number, payload: unknown): void {
    res.statusCode = status;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(payload));
  }

    /**
 * @description Handles json body for service orchestration.
 * @param req - Input req required to run this routine.
 * @returns Resolves when the routine has finished.
 */
private readJsonBody(req: IncomingMessage): Promise<unknown> {
    return new Promise((resolve, reject) => {
      let data = "";
      req.on("data", (chunk) => {
        data += chunk;
      });
      req.on("end", () => {
        if (!data) return resolve({});
        try {
          resolve(JSON.parse(data));
        } catch (err) {
          reject(err);
        }
      });
      req.on("error", reject);
    });
  }

    /**
 * @description Handles all sections for service orchestration.
 * @returns Returns the computed result for this routine.
 */
private readAllSections(): ConfigSectionPayload[] {
    const sections = this.listConfigFiles().map(({ name, filePath }) => {
      const json = fs.readFileSync(filePath, "utf-8");
      return { name, json };
    });
    return sections;
  }

    /**
 * @description Handles section for service orchestration.
 * @param name - Input name required to run this routine.
 * @returns Returns the computed result for this routine.
 */
private readSection(name: string): ConfigSectionPayload | null {
    const filePath = this.resolveConfigPath(name);
    if (!filePath) return null;
    const json = fs.readFileSync(filePath, "utf-8");
    return { name, json };
  }

    /**
 * @description Handles section for service orchestration.
 * @param name - Input name required to run this routine.
 * @param data - Input data required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
private writeSection(name: string, data: unknown): void {
    const filePath = this.resolveConfigPath(name);
    if (!filePath) throw new Error("Unknown section");
    const json = JSON.stringify(data, null, 2);
    fs.writeFileSync(filePath, json, "utf-8");
    logger.info(`[ConfigAPI] Updated ${name}`);
  }

    /**
 * @description Handles config files for service orchestration.
 * @returns Returns the computed result for this routine.
 */
private listConfigFiles(): Array<{ name: string; filePath: string }> {
    const results: Array<{ name: string; filePath: string }> = [];
    const rootConfig = path.join(process.cwd(), "data", "config.json");
    if (fs.existsSync(rootConfig)) {
      results.push({ name: "config", filePath: rootConfig });
    }

    const configDir = path.join(process.cwd(), "data", "config");
    if (fs.existsSync(configDir)) {
      const files = fs.readdirSync(configDir).filter((file) => file.endsWith(".json"));
      for (const file of files) {
        const name = path.basename(file, ".json");
        results.push({ name, filePath: path.join(configDir, file) });
      }
    }

    return results.sort((a, b) => a.name.localeCompare(b.name));
  }

    /**
 * @description Resolves config path for service orchestration.
 * @param name - Input name required to resolve runtime values.
 * @returns Returns the computed result for this routine.
 */
private resolveConfigPath(name: string): string | null {
    if (name === "config") {
      const rootConfig = path.join(process.cwd(), "data", "config.json");
      return fs.existsSync(rootConfig) ? rootConfig : null;
    }

    const configDir = path.join(process.cwd(), "data", "config");
    const candidate = path.join(configDir, `${name}.json`);
    return fs.existsSync(candidate) ? candidate : null;
  }
}
