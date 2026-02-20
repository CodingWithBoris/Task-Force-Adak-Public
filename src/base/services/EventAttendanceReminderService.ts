/**
 * @file src/base/services/EventAttendanceReminderService.ts
 * @description Provides 15-minute attendance reminder pings for scheduled event messages.
 */
import CustomClient from "../classes/CustomClient";
import EventAttendanceModel from "../schemas/EventAttendance";
import logger from "../../utils/logger";

const DEFAULT_LEAD_MINUTES = 15;
const DEFAULT_POLL_INTERVAL_MS = 60_000;
const LOOKBACK_DAYS = 60;
const MAX_MENTION_CHUNK = 40;

type AttendanceReminderRecord = {
  messageId: string;
  guildId?: string;
  channelId?: string;
  kind?: string;
  announcementContent?: string;
  eventTimeUnix?: number | null;
  reminder15SentAt?: Date | null;
  reminder15FallbackMessageIds?: string[];
  attendingUserIds?: string[];
  maybeUserIds?: string[];
};

/**
 * @description Parses event unix time from announcement content.
 * @param announcementContent - Input announcement content required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
function parseEventTimeUnix(announcementContent?: string): number | undefined {
  if (!announcementContent) return undefined;

  const preferredMatch = announcementContent.match(/<t:(\d{9,11}):F>/i);
  const fallbackMatch = announcementContent.match(/<t:(\d{9,11}):[a-z]>/i);
  const rawUnix = preferredMatch?.[1] ?? fallbackMatch?.[1];
  if (!rawUnix) return undefined;

  const unix = Number(rawUnix);
  if (!Number.isFinite(unix) || unix <= 0) return undefined;
  return Math.floor(unix);
}

/**
 * @description Chunks user ids for mention payload sizing.
 * @param userIds - Input user ids required to build outgoing data.
 * @returns Returns the computed result for this routine.
 */
function chunkUserIds(userIds: string[]): string[][] {
  const chunks: string[][] = [];
  for (let index = 0; index < userIds.length; index += MAX_MENTION_CHUNK) {
    chunks.push(userIds.slice(index, index + MAX_MENTION_CHUNK));
  }
  return chunks;
}

/**
 * @description Normalizes reminder recipient ids from attendance arrays.
 * @param record - Input record required to normalize runtime values.
 * @returns Returns the computed result for this routine.
 */
function getReminderUserIds(record: AttendanceReminderRecord): string[] {
  const attending = (record.attendingUserIds ?? []).map(String).filter((value) => /^\d{17,}$/.test(value));
  const maybe = (record.maybeUserIds ?? []).map(String).filter((value) => /^\d{17,}$/.test(value));
  return Array.from(new Set([...attending, ...maybe]));
}

/**
 * @description Builds reminder DM content.
 * @param leadMinutes - Input lead minutes required to format outgoing content.
 * @param eventUrl - Input event url required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function buildReminderDmContent(leadMinutes: number, eventUrl: string): string {
  return [
    `Event starts in **${leadMinutes} minutes**.`,
    eventUrl,
  ].join("\n");
}

/**
 * @description Builds fallback channel reminder content.
 * @param leadMinutes - Input lead minutes required to format outgoing content.
 * @param eventUrl - Input event url required to format outgoing content.
 * @param mentions - Input mentions required to format outgoing content.
 * @param isContinuation - Input continuation marker required to format outgoing content.
 * @returns Returns the computed result for this routine.
 */
function buildFallbackReminderContent(
  leadMinutes: number,
  eventUrl: string,
  mentions: string,
  isContinuation: boolean,
): string {
  if (isContinuation) {
    return [
      mentions,
      "DM reminder failed for you. Reminder continuation:",
      eventUrl,
    ].join("\n");
  }

  return [
    mentions,
    `I couldn't DM you, so here's your **${leadMinutes}-minute** event reminder.`,
    eventUrl,
  ].join("\n");
}

export default class EventAttendanceReminderService {
  private timer?: NodeJS.Timeout;
  private isPolling = false;
  private readonly leadMinutes: number;
  private readonly pollIntervalMs: number;
  private readonly enabled: boolean;

    /**
 * @description Initializes EventAttendanceReminderService with dependencies required for service orchestration.
 * @param client - Input client required to run this routine.
 */
constructor(private client: CustomClient) {
    const reminderConfig = this.client.config.events?.attendanceReminders;
    this.enabled = reminderConfig?.enabled !== false;
    this.leadMinutes = Math.max(1, Math.min(180, Math.floor(reminderConfig?.leadMinutes ?? DEFAULT_LEAD_MINUTES)));
    this.pollIntervalMs = Math.max(
      15_000,
      Math.min(10 * 60_000, Math.floor(reminderConfig?.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS)),
    );

    if (!this.enabled) {
      logger.info("[EventAttendanceReminder] Disabled via config.");
      return;
    }

    this.timer = setInterval(() => {
      this.safePoll().catch((err) => logger.warn("[EventAttendanceReminder] Poll failed", err));
    }, this.pollIntervalMs);

    this.client.once("ready", () => {
      this.safePoll().catch((err) => logger.warn("[EventAttendanceReminder] Initial poll failed", err));
    });

    logger.info(
      `[EventAttendanceReminder] Started (lead=${this.leadMinutes}m, interval=${this.pollIntervalMs}ms).`,
    );
  }

    /**
 * @description Runs guarded poll cycle.
 * @returns Resolves when the routine has finished.
 */
private async safePoll(): Promise<void> {
    if (!this.enabled) return;
    if (!this.client.isReady()) return;
    if (this.isPolling) return;
    this.isPolling = true;

    try {
      await this.poll();
    } finally {
      this.isPolling = false;
    }
  }

    /**
 * @description Polls attendance records and sends due reminders.
 * @returns Resolves when the routine has finished.
 */
private async poll(): Promise<void> {
    const nowUnix = Math.floor(Date.now() / 1000);
    const leadSeconds = this.leadMinutes * 60;
    const lookbackDate = new Date(Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000);

    const records = await EventAttendanceModel.find({
      kind: { $ne: "request" },
      updatedAt: { $gte: lookbackDate },
      $or: [{ reminder15SentAt: null }, { reminder15SentAt: { $exists: false } }],
    })
      .select({
        messageId: 1,
        guildId: 1,
        channelId: 1,
        kind: 1,
        announcementContent: 1,
        eventTimeUnix: 1,
        reminder15SentAt: 1,
        reminder15FallbackMessageIds: 1,
        attendingUserIds: 1,
        maybeUserIds: 1,
      })
      .lean<AttendanceReminderRecord[]>();

    for (const record of records) {
      if (!record.messageId || !record.channelId || !record.guildId) {
        continue;
      }

      const parsedEventTimeUnix = parseEventTimeUnix(record.announcementContent);
      const eventTimeUnix = typeof record.eventTimeUnix === "number"
        ? Math.floor(record.eventTimeUnix)
        : parsedEventTimeUnix;

      if (!eventTimeUnix) {
        continue;
      }

      const secondsUntilStart = eventTimeUnix - nowUnix;

      if (secondsUntilStart <= 0) {
        await this.markReminderSent(record.messageId, eventTimeUnix);
        continue;
      }

      if (secondsUntilStart > leadSeconds) {
        if (record.eventTimeUnix !== eventTimeUnix) {
          await EventAttendanceModel.updateOne(
            { messageId: record.messageId },
            { $set: { eventTimeUnix } },
          ).exec();
        }
        continue;
      }

      const recipientIds = getReminderUserIds(record);
      const eventUrl = `https://discord.com/channels/${record.guildId}/${record.channelId}/${record.messageId}`;

      if (!recipientIds.length) {
        await this.markReminderSent(record.messageId, eventTimeUnix, []);
        continue;
      }

      const dmFailedUserIds: string[] = [];
      for (const userId of recipientIds) {
        const user = await this.client.users.fetch(userId).catch(() => null);
        if (!user) {
          dmFailedUserIds.push(userId);
          continue;
        }

        const dmSent = await user.send({
          content: buildReminderDmContent(this.leadMinutes, eventUrl),
        }).catch(() => null);

        if (!dmSent) {
          dmFailedUserIds.push(userId);
        }
      }

      let fallbackMessageIds: string[] = [];

      if (dmFailedUserIds.length > 0) {
        const channel = await this.client.channels.fetch(record.channelId).catch(() => null);
        if (!channel || !channel.isTextBased() || !("send" in channel)) {
          logger.warn("[EventAttendanceReminder] Could not fetch fallback channel for reminder", {
            messageId: record.messageId,
            channelId: record.channelId,
          });
          continue;
        }

        const chunks = chunkUserIds(dmFailedUserIds);
        let sentAllFallbackChunks = true;
        const sentMessageIds: string[] = [];

        for (const [index, chunk] of chunks.entries()) {
          const mentions = chunk.map((userId) => `<@${userId}>`).join(" ");
          const content = buildFallbackReminderContent(
            this.leadMinutes,
            eventUrl,
            mentions,
            index > 0,
          );

          const sent = await channel.send({
            content,
            allowedMentions: { parse: [], users: chunk },
          }).catch((err: unknown) => {
            logger.warn("[EventAttendanceReminder] Failed to send fallback reminder chunk", {
              messageId: record.messageId,
              channelId: record.channelId,
              error: err,
            });
            return null;
          });

          if (!sent) {
            sentAllFallbackChunks = false;
            break;
          }

          sentMessageIds.push(sent.id);
        }

        if (!sentAllFallbackChunks) {
          continue;
        }

        fallbackMessageIds = sentMessageIds;
      }

      await this.markReminderSent(record.messageId, eventTimeUnix, fallbackMessageIds);
    }
  }

    /**
 * @description Marks reminder as sent for an event attendance record.
 * @param messageId - Input message id required to update existing data.
 * @param eventTimeUnix - Input event time unix required to update existing data.
 * @param fallbackMessageIds - Input fallback message ids required to update existing data.
 * @returns Resolves when the routine has finished.
 */
private async markReminderSent(
    messageId: string,
    eventTimeUnix?: number,
    fallbackMessageIds: string[] = [],
  ): Promise<void> {
    const setPayload: Record<string, unknown> = {
      reminder15SentAt: new Date(),
      reminder15FallbackMessageIds: Array.from(new Set(fallbackMessageIds.map(String))),
    };
    if (typeof eventTimeUnix === "number") {
      setPayload.eventTimeUnix = Math.floor(eventTimeUnix);
    }

    await EventAttendanceModel.updateOne(
      { messageId },
      { $set: setPayload },
    ).exec();
  }
}
