/**
 * @file src/events/guild/AutoEventQuotaCreate.ts
 * @description Handles the auto event quota create event pipeline for guild-level Discord activity, coordinating side effects and service calls used by TF-A.
 */
import { Events, Message } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";
import { sendModLog } from "../../utils/modLog";
import { upsertEventQuotaFromLog } from "../../utils/eventQuotaAuto";

/**
 * @description Retrieves auto log channel ids for event handling.
 * @param client - Input client required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getAutoLogChannelIds(client: CustomClient): string[] {
  const config = client.config;
  const fromConfig = config.eventQuota?.autoLogChannelIds;
  if (fromConfig && fromConfig.length) return fromConfig;
  return config.logChannelIds ?? [];
}

/**
 * @description Builds log content for event handling.
 * @param source - Input source required to build the required output.
 * @param message - Input message required to build the required output.
 * @param hostId - Input host id required to build the required output.
 * @param coHostId - Input co host id required to build the required output.
 * @returns Returns the computed result for this routine.
 */
function buildLogContent(
  source: string,
  message: Message,
  hostId?: string,
  coHostId?: string
) {
  return [
    "# Auto Qouta Recorded",
    `Source: ${source}`,
    `Host: ${hostId ? `<@${hostId}>` : "None"}`,
    `Co-Host: ${coHostId ? `<@${coHostId}>` : "None"}`,
    `Log: ${message.url}`,
    `Message ID: ${message.id}`,
    `At: <t:${Math.floor(Date.now() / 1000)}:F>`,
  ].join("\n");
}

export default class AutoEventQuotaCreate extends Event {
    /**
 * @description Initializes AutoEventQuotaCreate with dependencies required for event handling.
 * @param client - Input client required to run this routine.
 */
constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "Auto-records event quota based on log messages.",
      once: false,
    });
  }

    /**
 * @description Executes the main routine for event handling.
 * @param message - Input message required to execute the routine.
 * @returns Completes after applying side effects for this routine.
 */
public async Execute(message: Message): Promise<void> {
    const client = this.client as CustomClient;
    if (!message.guild) return;

    const autoEnabled = client.config.eventQuota?.autoLogEnabled ?? true;
    if (!autoEnabled) return;

    const logChannelIds = getAutoLogChannelIds(client);
    if (!logChannelIds.length || !logChannelIds.includes(message.channelId)) return;

    try {
      const result = await upsertEventQuotaFromLog(message);
      if (!result.created && !result.updated) return;

      const content = buildLogContent(
        result.created ? "created" : "updated",
        message,
        result.hostId,
        result.coHostId
      );
      await sendModLog(client, "qoutaLog", content);
    } catch (err) {
      logger.error("[AutoQouta] Failed to process log message", err);
    }
  }
}
