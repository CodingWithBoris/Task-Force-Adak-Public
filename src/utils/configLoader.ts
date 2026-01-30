import "dotenv/config";
import fs from "fs";
import path from "path";
import IConfig from "../base/interfaces/IConfig";
import logger from "./logger";

type JsonRecord = Record<string, any>;

function isPlainObject(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function mergeInto(target: JsonRecord, source: JsonRecord): JsonRecord {
  for (const [key, value] of Object.entries(source)) {
    if (isPlainObject(value) && isPlainObject(target[key])) {
      mergeInto(target[key] as JsonRecord, value);
    } else {
      target[key] = value;
    }
  }
  return target;
}

function readJson(filePath: string): JsonRecord {
  const raw = fs.readFileSync(filePath, "utf8");
  return JSON.parse(raw) as JsonRecord;
}

function resolveInclude(baseDir: string, includePath: string): string {
  return path.isAbsolute(includePath) ? includePath : path.resolve(baseDir, includePath);
}

function loadConfigFile(filePath: string, visited: Set<string>): JsonRecord {
  const resolved = path.resolve(filePath);
  if (visited.has(resolved)) {
    logger.warn(`[Config] Skipping already-loaded config include: ${resolved}`);
    return {};
  }
  if (!fs.existsSync(resolved)) {
    logger.warn(`[Config] Config include missing: ${resolved}`);
    return {};
  }

  visited.add(resolved);

  const raw = readJson(resolved);
  const baseDir = path.dirname(resolved);
  const includes = Array.isArray(raw.includes) ? raw.includes : [];
  const merged: JsonRecord = {};

  for (const includePath of includes) {
    if (typeof includePath !== "string") continue;
    const resolvedInclude = resolveInclude(baseDir, includePath);
    mergeInto(merged, loadConfigFile(resolvedInclude, visited));
  }

  const { includes: _ignored, ...rest } = raw;
  mergeInto(merged, rest);
  return merged;
}

function applyEnvOverrides(config: JsonRecord): JsonRecord {
  const env = process.env;
  const pick = (...keys: string[]): string | undefined => {
    for (const key of keys) {
      const value = env[key];
      if (value !== undefined && value !== "") return value;
    }
    return undefined;
  };

  const token = pick("DISCORD_TOKEN", "TOKEN");
  if (token) config.token = token;

  const clientId = pick("CLIENT_ID");
  if (clientId) config.clientId = clientId;

  const guildId = pick("GUILD_ID");
  if (guildId) config.guildId = guildId;

  const openaiKey = pick("OPENAI_API_KEY");
  if (openaiKey) config.OPENAI_API_KEY = openaiKey;

  const mongoUri = pick("MONGO_URI", "MONGODB_URI");
  if (mongoUri) config.mongoURI = mongoUri;

  const bloxlinkKey = pick("BLOXLINK_API_KEY");
  if (bloxlinkKey) config.bloxlinkApiKey = bloxlinkKey;

  const serviceAccountFile = pick("GOOGLE_SERVICE_ACCOUNT_FILE");
  if (serviceAccountFile) config.googleServiceAccountFile = serviceAccountFile;

  const oauthClientFile = pick("GOOGLE_OAUTH_CLIENT_FILE");
  const oauthRefreshToken = pick("GOOGLE_OAUTH_REFRESH_TOKEN");
  if (oauthClientFile || oauthRefreshToken) {
    if (!config.googleOAuth || typeof config.googleOAuth !== "object") {
      config.googleOAuth = {};
    }
    if (oauthClientFile) config.googleOAuth.clientFile = oauthClientFile;
    if (oauthRefreshToken) config.googleOAuth.refreshToken = oauthRefreshToken;
  }

  const sttKey = pick("STT_API_KEY", "DEEPGRAM_API_KEY");
  if (sttKey) {
    if (!config.stt || typeof config.stt !== "object") {
      config.stt = {};
    }
    config.stt.apiKey = sttKey;
  }

  return config;
}

export function loadConfig(configPath?: string): IConfig {
  const defaultPath = path.resolve(process.cwd(), "data", "config.json");
  const resolved = configPath ? path.resolve(configPath) : defaultPath;
  const config = loadConfigFile(resolved, new Set()) as JsonRecord;
  return applyEnvOverrides(config) as IConfig;
}
