/**
 * @file src/scripts/forceFormGrade.ts
 * @description Provides the force form grade maintenance script for one-off TF-A operational, migration, or diagnostic tasks.
 */
import { Events } from "discord.js";
import mongoose from "mongoose";
import CustomClient from "../base/classes/CustomClient";
import FormAutoGradeService from "../base/services/FormAutoGradeService";
import FormAutoGradeStateModel from "../base/schemas/FormAutoGradeState";
import logger from "../utils/logger";

/**
 * @description Handles logic for maintenance script execution.
 * @returns Completes after applying side effects for this routine.
 */
async function main(): Promise<void> {
  const client = new CustomClient();
  const token =
    process.env.TOKEN ||
    process.env.DISCORD_TOKEN ||
    client.config.token;

  if (!token) {
    throw new Error("Missing token. Set TOKEN/DISCORD_TOKEN or config.token.");
  }
  if (!client.config.mongoURI) {
    throw new Error("Missing mongoURI in config.");
  }

  client.once(Events.ClientReady, async () => {
    try {
      await mongoose.connect(client.config.mongoURI);
      const formIdArg = process.argv[2];
      const forms = client.config.formsAutoGrade?.forms ?? [];
      if (!forms.length) {
        throw new Error("No forms configured in formsAutoGrade.");
      }
      const targetForm = formIdArg
        ? forms.find((form) => form.formId === formIdArg || form.name === formIdArg)
        : forms[0];

      if (!targetForm) {
        throw new Error("Requested form not found in config.");
      }

      await FormAutoGradeStateModel.updateOne(
        { formId: targetForm.formId },
        { lastRow: 0 },
        { upsert: true },
      ).exec();

      const service = new FormAutoGradeService(client);
      await service.pollAll();

      logger.info("[forceFormGrade] Latest form response regraded.");
    } catch (err) {
      logger.error("[forceFormGrade] Failed", err);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect().catch(() => null);
      client.destroy();
    }
  });

  await client.login(token);
}

main().catch((err) => {
  logger.error("[forceFormGrade] Unhandled error", err);
  process.exit(1);
});
