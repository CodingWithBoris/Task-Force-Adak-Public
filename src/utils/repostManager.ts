/**
 * @file src/utils/repostManager.ts
 * @description Provides reusable repost manager utilities that centralize shared helper behavior used throughout TF-A features.
 */
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} from "discord.js";
import CustomClient from "../base/classes/CustomClient";
import RepostJobModel from "../base/schemas/RepostJob";
import type { IRepostJob } from "../base/schemas/RepostJob";
import logger from "./logger";

const REPOST_DELAY_MS = 12 * 60 * 60 * 1000; // 12 hours
const REMINDER_DELAYS_MS = [
  60 * 60 * 1000,
];
const REMINDER_REPEAT_MS = 60 * 60 * 1000;

const timers = new Map<string, NodeJS.Timeout>();

/**
 * @description Builds repost row for shared utility behavior.
 * @param id - Input id required to build the required output.
 * @param label - Input label required to build the required output.
 * @returns Returns the computed result for this routine.
 */
export function buildRepostRow(id: string, label: string) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(id)
      .setLabel(label)
      .setStyle(ButtonStyle.Secondary)
  );
}

/**
 * @description Handles timer for shared utility behavior.
 * @param jobId - Input job id required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function clearTimer(jobId: string) {
  const t = timers.get(jobId);
  if (t) {
    clearTimeout(t);
    timers.delete(jobId);
  }
}

/**
 * @description Retrieves reminder delay ms for shared utility behavior.
 * @param reminderIndex - Input reminder index required to retrieve the required data.
 * @returns Returns the computed result for this routine.
 */
function getReminderDelayMs(reminderIndex: number | null | undefined) {
  if (
    typeof reminderIndex !== "number" ||
    !Number.isFinite(reminderIndex) ||
    reminderIndex < 0
  ) {
    return REMINDER_DELAYS_MS[0];
  }
  if (reminderIndex < REMINDER_DELAYS_MS.length) {
    return REMINDER_DELAYS_MS[reminderIndex];
  }
  return REMINDER_REPEAT_MS;
}

/**
 * @description Handles next reminder for job for shared utility behavior.
 * @param client - Input client required to run this routine.
 * @param job - Input job required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
async function scheduleNextReminderForJob(
  client: CustomClient,
  job: IRepostJob
): Promise<void> {
  const delayMs = getReminderDelayMs(job.reminderIndex);
  job.nextPostAt = new Date(Date.now() + delayMs);
  job.reminderIndex =
    typeof job.reminderIndex === "number" &&
    Number.isFinite(job.reminderIndex) &&
    job.reminderIndex >= 0
      ? job.reminderIndex + 1
      : 1;
  await job.save();
  await scheduleRepost(client, job.jobId);
}

/**
 * @description Posts now for shared utility behavior.
 * @param client - Input client required to post the operation result.
 * @param jobId - Input job id required to post the operation result.
 * @returns Resolves when the routine has finished.
 */
async function postNow(client: CustomClient, jobId: string) {
  const job = await RepostJobModel.findOne({ jobId });
  if (!job) return;

  try {
    const channel = await client.channels.fetch(job.channelId);
    if (!channel || !channel.isTextBased() || channel.isDMBased()) return;

    if (job.messageId && "messages" in channel) {
      const existing = await channel.messages.fetch(job.messageId).catch(() => null);
      if (existing) {
        await existing.delete().catch(() => null);
      }
    }

    const sent = await channel.send({
      content: job.content,
      components: [buildRepostRow(job.jobId, job.buttonLabel)],
    });

    job.messageId = sent.id;
    await scheduleNextReminderForJob(client, job);
    logger.info(`[Repost] posted job=${jobId} to channel=${job.channelId}`);
  } catch (err) {
    logger.error(`[Repost] Failed to send repost for job ${jobId}`, err);
  }
}

/**
 * @description Handles repost for shared utility behavior.
 * @param client - Input client required to run this routine.
 * @param jobId - Input job id required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function scheduleRepost(client: CustomClient, jobId: string): Promise<void> {
  clearTimer(jobId);
  const job = await RepostJobModel.findOne({ jobId });
  if (!job || !job.nextPostAt) {
    logger.warn(`[Repost] schedule skipped: job=${jobId} missing job or nextPostAt`);
    return;
  }

  const delay = job.nextPostAt.getTime() - Date.now();
  if (delay <= 0) {
    logger.info(`[Repost] job=${jobId} due now; posting immediately`);
    await postNow(client, jobId);
    return;
  }

  logger.info(`[Repost] scheduling job=${jobId} for ${job.nextPostAt.toISOString()} (in ${Math.round(delay / 1000)}s)`);
  const t = setTimeout(async () => {
    clearTimer(jobId);
    await postNow(client, jobId);
  }, delay);
  timers.set(jobId, t);
}

/**
 * @description Handles all reposts for shared utility behavior.
 * @param client - Input client required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function scheduleAllReposts(client: CustomClient): Promise<void> {
  const jobs = await RepostJobModel.find({ nextPostAt: { $ne: null } }).exec();
  logger.info(`[Repost] scheduling all (${jobs.length}) pending jobs`);
  for (const job of jobs) {
    await scheduleRepost(client, job.jobId);
  }
}

/**
 * @description Sets next post for shared utility behavior.
 * @param jobId - Input job id required to apply state updates.
 * @returns Resolves when the routine has finished.
 */
export async function setNextPost(jobId: string): Promise<Date> {
  const next = new Date(Date.now() + REPOST_DELAY_MS);
  await RepostJobModel.findOneAndUpdate(
    { jobId },
    { nextPostAt: next, reminderIndex: 0 },
    { new: true, upsert: true }
  ).exec();
  return next;
}

/**
 * @description Handles next reminder for shared utility behavior.
 * @param client - Input client required to run this routine.
 * @param jobId - Input job id required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function scheduleNextReminder(
  client: CustomClient,
  jobId: string
): Promise<void> {
  const job = await RepostJobModel.findOne({ jobId });
  if (!job) return;
  await scheduleNextReminderForJob(client, job);
}

/**
 * @description Handles due reposts for shared utility behavior.
 * @param client - Input client required to run this routine.
 * @returns Completes after applying side effects for this routine.
 */
export async function pollDueReposts(client: CustomClient): Promise<void> {
  const now = new Date();
  const dueJobs = await RepostJobModel.find({
    nextPostAt: { $ne: null, $lte: now },
  }).exec();

  if (dueJobs.length) {
    logger.info(`[Repost] polling found ${dueJobs.length} due job(s)`);
  }

  for (const job of dueJobs) {
    try {
      await postNow(client, job.jobId);
    } catch (err) {
      logger.error(`[Repost] Poll send failed for job ${job.jobId}`, err);
    }
  }
}

/**
 * @description Starts repost watcher for shared utility behavior.
 * @param client - Input client required to start the workflow.
 * @param intervalMs - Input interval ms required to start the workflow.
 * @returns Returns the computed result for this routine.
 */
export function startRepostWatcher(client: CustomClient, intervalMs = 60_000) {
  // Kick off an immediate poll, then interval.
  pollDueReposts(client).catch((err) =>
    logger.error("[Repost] Initial poll failed", err)
  );
  setInterval(() => {
    pollDueReposts(client).catch((err) =>
      logger.error("[Repost] Poll tick failed", err)
    );
  }, intervalMs);
}
