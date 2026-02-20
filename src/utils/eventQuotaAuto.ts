/**
 * @file src/utils/eventQuotaAuto.ts
 * @description Provides reusable event quota auto utilities that centralize shared helper behavior used throughout TF-A features.
 */
import { Message } from "discord.js";
import EventQuotaModel from "../base/schemas/EventQuota";

const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF\u2060]/g;

/**
 * @description Handles mention id for shared utility behavior.
 * @param line - Input line required to run this routine.
 * @returns Returns the computed result for this routine.
 */
function extractMentionId(line: string): string | null {
  const match = line.match(/<@!?(\d+)>/);
  return match ? match[1] : null;
}

/**
 * @description Parses event log participants for shared utility behavior.
 * @param content - Input content required to parse incoming input.
 * @returns Returns the computed result for this routine.
 */
export function parseEventLogParticipants(content: string): {
  hostId?: string;
  coHostId?: string;
} | null {
  const cleaned = content.normalize("NFKC").replace(ZERO_WIDTH_RE, "");
  if (!/##\s*participants/i.test(cleaned)) return null;

  const lines = cleaned
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/[*`]/g, "")
        .replace(/^>+\s?/, "")
        .trim()
    );

  let hostId: string | undefined;
  let coHostId: string | undefined;

  for (const line of lines) {
    if (/co[-\s]?host\s*:/i.test(line)) {
      const id = extractMentionId(line);
      if (id) coHostId = id;
      continue;
    }
    if (/host\s*:/i.test(line)) {
      const id = extractMentionId(line);
      if (id) hostId = id;
    }
  }

  if (!hostId && !coHostId) return null;
  if (coHostId && coHostId === hostId) coHostId = undefined;

  return { hostId, coHostId };
}

/**
 * @description Handles event quota from log for shared utility behavior.
 * @param message - Input message required to run this routine.
 * @returns Resolves when the routine has finished.
 */
export async function upsertEventQuotaFromLog(message: Message) {
  const parsed = parseEventLogParticipants(message.content ?? "");
  if (!parsed) return { created: false, updated: false };

  const hostId = parsed.hostId;
  const coHostId = parsed.coHostId;

  const existing = await EventQuotaModel.findOne({ messageId: message.id }).exec();
  if (!existing) {
    if (!hostId) return { created: false, updated: false };

    await EventQuotaModel.create({
      guildId: message.guildId,
      channelId: message.channelId,
      messageId: message.id,
      eventTimestamp: message.createdAt,
      hostUserId: hostId,
      hostClaimedAt: message.createdAt,
      coHostUserId: coHostId,
      coHostClaimedAt: coHostId ? message.createdAt : undefined,
    });

    return { created: true, updated: false, hostId, coHostId };
  }

  let changed = false;
  if (hostId && hostId !== existing.hostUserId) {
    existing.hostUserId = hostId;
    existing.hostClaimedAt = message.editedAt ?? new Date();
    changed = true;
  }

  if (coHostId && coHostId !== existing.coHostUserId) {
    existing.coHostUserId = coHostId;
    existing.coHostClaimedAt = message.editedAt ?? new Date();
    changed = true;
  }

  if (changed) await existing.save();

  return { created: false, updated: changed, hostId, coHostId };
}
