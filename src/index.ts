import CustomClient from "./base/classes/CustomClient";
import logger from "./utils/logger";

process.on("unhandledRejection", (err) => {
  logger.error("Unhandled promise rejection", err);
});

process.on("uncaughtException", (err) => {
  logger.error("Uncaught exception", err);
});

const client = new CustomClient();
client.Init();
