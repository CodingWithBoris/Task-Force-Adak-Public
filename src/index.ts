/**
 * @file src/index.ts
 * @description Application entrypoint that initializes the bot client, loads runtime handlers, and coordinates startup/shutdown behavior.
 */
import CustomClient from "./base/classes/CustomClient";
import logger from "./utils/logger";
import mongoose from "mongoose";
import "./utils/ErrorHandler";

const client = new CustomClient();

/**
 * @description Handles shutdown for module execution.
 * @param signal - Input signal required to run this routine.
 * @returns Resolves when the routine has finished.
 */
async function gracefulShutdown(signal: string) {
  logger.info(`[Shutdown] Received ${signal}, starting graceful shutdown...`);

  try {
    logger.info("[Shutdown] Destroying Discord client...");
    client.destroy();

    logger.info("[Shutdown] Closing database connections...");
    await mongoose.connection.close();

    logger.info("[Shutdown] Cleanup completed successfully");
    process.exit(0);
  } catch (err) {
    logger.error("[Shutdown] Error during shutdown", err);
    process.exit(1);
  }
}

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

client.Init().catch((err) => {
  logger.error("[Startup] Failed to initialize client", err);
  process.exit(1);
});
