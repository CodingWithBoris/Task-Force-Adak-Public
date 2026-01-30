import fs from "fs";
import path from "path";
import readline from "readline";
import { google } from "googleapis";
import { loadConfig } from "../utils/configLoader";

const SCOPES = [
  "https://www.googleapis.com/auth/documents",
  "https://www.googleapis.com/auth/drive",
];

function readJson(filePath: string) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function askQuestion(prompt: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) =>
    rl.question(prompt, (answer) => {
      rl.close();
      resolve(answer.trim());
    }),
  );
}

async function main(): Promise<void> {
  const config = loadConfig();
  const clientFileArg = process.argv[2];
  const clientFile = clientFileArg ?? config.googleOAuth?.clientFile ?? "google-oauth-client.json";
  const clientPath = path.join(process.cwd(), "data", clientFile);

  if (!fs.existsSync(clientPath)) {
    throw new Error(`OAuth client file not found: ${clientPath}`);
  }

  const raw = readJson(clientPath);
  const creds = raw.installed ?? raw.web ?? raw;
  if (!creds?.client_id || !creds?.client_secret) {
    throw new Error("OAuth client file is missing client_id/client_secret.");
  }

  const redirectUri =
    Array.isArray(creds.redirect_uris) && creds.redirect_uris.length
      ? creds.redirect_uris[0]
      : "http://localhost";

  const oauth2 = new google.auth.OAuth2(creds.client_id, creds.client_secret, redirectUri);

  const authUrl = oauth2.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: SCOPES,
  });

  console.log("Open this URL in your browser and approve access:");
  console.log(authUrl);
  console.log("");

  const code = await askQuestion("Paste the authorization code here: ");
  if (!code) throw new Error("No authorization code provided.");

  const tokenResponse = await oauth2.getToken(code);
  const refreshToken = tokenResponse.tokens.refresh_token;
  if (!refreshToken) {
    throw new Error("No refresh token returned. Try again with prompt=consent.");
  }

  console.log("");
  console.log("Refresh token:");
  console.log(refreshToken);
}

main().catch((err) => {
  console.error("OAuth token exchange failed:", err);
  process.exit(1);
});
