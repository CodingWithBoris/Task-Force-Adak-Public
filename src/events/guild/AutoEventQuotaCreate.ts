import { Events, Message } from "discord.js";
import Event from "../../base/classes/Event";
import CustomClient from "../../base/classes/CustomClient";
import logger from "../../utils/logger";
import { sendModLog } from "../../utils/modLog";
import { upsertEventQuotaFromLog } from "../../utils/eventQuotaAuto";

function getAutoLogChannelIds(client: CustomClient): string[] {
  const config = client.config;
  const fromConfig = config.eventQuota?.autoLogChannelIds;
  if (fromConfig && fromConfig.length) return fromConfig;
  return config.logChannelIds ?? [];
}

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
  constructor(client: CustomClient) {
    super(client, {
      name: Events.MessageCreate,
      description: "Auto-records event quota based on log messages.",
      once: false,
    });
  }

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
