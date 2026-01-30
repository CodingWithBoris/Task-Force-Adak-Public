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
  10 * 60 * 1000,
];
const REMINDER_REPEAT_MS = 10 * 60 * 1000;

const timers = new Map<string, NodeJS.Timeout>();

export function buildRepostRow(id: string, label: string) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(id)
      .setLabel(label)
      .setStyle(ButtonStyle.Secondary)
  );
}

function clearTimer(jobId: string) {
  const t = timers.get(jobId);
  if (t) {
    clearTimeout(t);
    timers.delete(jobId);
  }
}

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

async function postNow(client: CustomClient, jobId: string) {
  const job = await RepostJobModel.findOne({ jobId });
  if (!job) return;

  try {
    const channel = await client.channels.fetch(job.channelId);
    if (!channel || !channel.isTextBased() || channel.isDMBased()) return;

    await channel.send({
      content: job.content,
      components: [buildRepostRow(job.jobId, job.buttonLabel)],
    });

    await scheduleNextReminderForJob(client, job);
    logger.info(`[Repost] posted job=${jobId} to channel=${job.channelId}`);
  } catch (err) {
    logger.error(`[Repost] Failed to send repost for job ${jobId}`, err);
  }
}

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

export async function scheduleAllReposts(client: CustomClient): Promise<void> {
  const jobs = await RepostJobModel.find({ nextPostAt: { $ne: null } }).exec();
  logger.info(`[Repost] scheduling all (${jobs.length}) pending jobs`);
  for (const job of jobs) {
    await scheduleRepost(client, job.jobId);
  }
}

export async function setNextPost(jobId: string): Promise<Date> {
  const next = new Date(Date.now() + REPOST_DELAY_MS);
  await RepostJobModel.findOneAndUpdate(
    { jobId },
    { nextPostAt: next, reminderIndex: 0 },
    { new: true, upsert: true }
  ).exec();
  return next;
}

export async function scheduleNextReminder(
  client: CustomClient,
  jobId: string
): Promise<void> {
  const job = await RepostJobModel.findOne({ jobId });
  if (!job) return;
  await scheduleNextReminderForJob(client, job);
}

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
